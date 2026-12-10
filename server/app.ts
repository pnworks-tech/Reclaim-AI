import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import {
  getAdminPasscodeEnv,
  getAllowedOrigins,
  getGeminiApiKey,
  getMatchingWeights,
  updateMatchingWeights,
} from './config.ts';
import {
  hashPassword,
  isValidCoordinates,
  isValidIsoDate,
  optionalAuth,
  requireAdmin,
  requireAuth,
  requireStreamAuth,
  sanitizeString,
  signAuthToken,
  signStreamTicket,
  timingSafeEqualStrings,
  validateImageUrl,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth/security.ts';
import { generateReportId, getDbMode, store } from './db/store.ts';
import {
  analyzeUploadedItemImage,
  getActiveAIProvider,
  runFullMatchSweep,
  runMatchingForItem,
} from './ai/matchingService.ts';
import { emitNotification, registerNotificationStream } from './notifications/hub.ts';
import {
  ITEM_CATEGORIES,
  type ItemCategory,
  type ItemRecord,
  type ItemStatus,
  type UserProfile,
} from '../src/types/reclaim.ts';

function toPublicUser(user: {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  campusId?: string;
  phone?: string;
  createdAt: string;
}): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    campusId: user.campusId,
    phone: user.phone,
    createdAt: user.createdAt,
  };
}

function redactItemForViewer(item: ItemRecord, viewer?: AuthenticatedRequest['user']): ItemRecord {
  const isOwnerOrAdmin = viewer && (viewer.role === 'admin' || viewer.sub === item.userId);
  if (isOwnerOrAdmin) {
    return item;
  }
  const copy = { ...item };
  delete copy.contactInfo;
  return copy;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers (configured to allow Leaflet OpenStreetMap tiles, Google Fonts, and uploaded data images)
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https://*.tile.openstreetmap.org'],
          connectSrc: ["'self'", 'https://*.tile.openstreetmap.org'],
          frameAncestors: ["'self'", 'https://aistudio.google.com', 'https://*.google.com'],
        },
      },
      crossOriginEmbedderPolicy: false,
      frameguard: false, // AI Studio preview runs inside an iframe
    })
  );

  const allowedOrigins = getAllowedOrigins();
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Not allowed by CORS policy'));
      },
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: false,
    })
  );

  app.use(express.json({ limit: '8mb' }));

  const skipRateLimit = () =>
    process.env.VITEST === 'true' && process.env.TEST_RATE_LIMIT !== 'true';

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 40,
    standardHeaders: true,
    legacyHeaders: false,
    skip: skipRateLimit,
    message: { error: 'Too many authentication attempts. Please try again later.' },
  });

  const apiWriteLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 150,
    standardHeaders: true,
    legacyHeaders: false,
    skip: skipRateLimit,
    message: { error: 'Too many requests. Please slow down briefly.' },
  });

  // --- Platform Status & Health ---
  app.get('/api/status', async (_req, res) => {
    const provider = getActiveAIProvider();
    const adminClaimed = await store.hasAnyAdmin();
    res.json({
      dbMode: getDbMode(),
      aiConfigured: Boolean(getGeminiApiKey()),
      aiEngineName: provider.name,
      adminClaimed,
      adminPasscodeEnvSet: Boolean(getAdminPasscodeEnv()),
      weights: getMatchingWeights(),
    });
  });

  app.get('/api/stats', async (_req, res) => {
    const stats = await store.getStats();
    res.json(stats);
  });

  // --- Authentication ---
  app.post('/api/auth/register', authLimiter, async (req, res) => {
    try {
      const name = sanitizeString(req.body?.name, 80);
      const email = sanitizeString(req.body?.email, 120).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const confirmPassword =
        typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';
      const campusId = sanitizeString(req.body?.campusId, 40) || undefined;
      const phone = sanitizeString(req.body?.phone, 30) || undefined;

      if (!name || name.length < 2) {
        res.status(400).json({ error: 'Full name must be at least 2 characters.' });
        return;
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
        return;
      }
      if (password !== confirmPassword) {
        res.status(400).json({ error: 'Passwords do not match.' });
        return;
      }

      const existing = await store.findUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const created = await store.createUser({
        name,
        email,
        passwordHash: hashPassword(password),
        role: 'user',
        campusId,
        phone,
      });

      const token = signAuthToken(created);
      res.status(201).json({ token, user: toPublicUser(created) });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Unable to create account right now.' });
    }
  });

  app.post('/api/auth/login', authLimiter, async (req, res) => {
    try {
      const email = sanitizeString(req.body?.email, 120).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const user = await store.findUserByEmail(email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = signAuthToken(user);
      res.json({ token, user: toPublicUser(user) });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Login failed.' });
    }
  });

  // One-time First-Run Admin Claim (locks itself once claimed or when ADMIN_PASSCODE is configured)
  app.post('/api/auth/admin/claim', authLimiter, async (req, res) => {
    try {
      const envPasscode = getAdminPasscodeEnv();
      const alreadyClaimed = await store.hasAnyAdmin();
      if (envPasscode || alreadyClaimed) {
        res.status(403).json({
          error: 'Admin setup is already locked. Please use Admin Sign In.',
        });
        return;
      }

      const name = sanitizeString(req.body?.name, 80) || 'Campus Admin';
      const email = sanitizeString(req.body?.email, 120).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Please enter a valid admin email.' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'Admin password must be between 6 and 128 characters.' });
        return;
      }

      const existing = await store.findUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'Email is already registered as a standard account.' });
        return;
      }

      const adminUser = await store.createUser({
        name,
        email,
        passwordHash: hashPassword(password),
        role: 'admin',
      });

      const token = signAuthToken(adminUser);
      res.status(201).json({ token, user: toPublicUser(adminUser) });
    } catch (err) {
      console.error('Admin claim error:', err);
      res.status(500).json({ error: 'Failed to claim admin access.' });
    }
  });

  app.post('/api/auth/admin/login', authLimiter, async (req, res) => {
    try {
      const email = sanitizeString(req.body?.email, 120).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const envPasscode = getAdminPasscodeEnv();

      if (!password) {
        res.status(400).json({ error: 'Password or passcode is required.' });
        return;
      }

      if (envPasscode) {
        if (!timingSafeEqualStrings(password, envPasscode)) {
          res.status(401).json({ error: 'Invalid admin passcode.' });
          return;
        }
        const adminEmail = email || 'admin@reclaim.local';
        let adminUser = await store.findUserByEmail(adminEmail);
        if (adminUser && adminUser.role !== 'admin') {
          res.status(403).json({ error: 'Please use a dedicated administrator email address.' });
          return;
        }
        if (!adminUser) {
          adminUser = await store.createUser({
            name: 'RECLAIM Admin',
            email: adminEmail,
            passwordHash: hashPassword(envPasscode),
            role: 'admin',
          });
        }
        const token = signAuthToken(adminUser);
        res.json({ token, user: toPublicUser(adminUser) });
        return;
      }

      if (!email) {
        res.status(400).json({ error: 'Admin email and password are required.' });
        return;
      }

      const user = await store.findUserByEmail(email);
      if (!user || user.role !== 'admin' || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid admin credentials.' });
        return;
      }
      const token = signAuthToken(user);
      res.json({ token, user: toPublicUser(user) });
    } catch (err) {
      console.error('Admin login error:', err);
      res.status(500).json({ error: 'Admin login failed.' });
    }
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthenticatedRequest, res) => {
    const user = await store.findUserById(req.user!.sub);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  app.patch('/api/auth/me', requireAuth, async (req: AuthenticatedRequest, res) => {
    const name = sanitizeString(req.body?.name, 80);
    const campusId =
      req.body?.campusId !== undefined ? sanitizeString(req.body.campusId, 40) : undefined;
    const phone = req.body?.phone !== undefined ? sanitizeString(req.body.phone, 30) : undefined;

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Name must be at least 2 characters.' });
      return;
    }
    const existing = await store.findUserById(req.user!.sub);
    if (!existing) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const updated = await store.updateUserProfile(req.user!.sub, {
      name,
      campusId: campusId !== undefined ? campusId : existing.campusId,
      phone: phone !== undefined ? phone : existing.phone,
    });
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: toPublicUser(updated) });
  });

  // --- Items API ---
  app.get('/api/items', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const items = await store.listItems();
      const isAdmin = req.user?.role === 'admin';
      const search = sanitizeString(req.query.q, 100).toLowerCase();
      const category = sanitizeString(req.query.category, 60);
      const locationFilter = sanitizeString(req.query.location, 100).toLowerCase();
      const reportType = sanitizeString(req.query.type, 10);
      const dateFilter = sanitizeString(req.query.date, 20);
      const mineOnly = req.query.mine === 'true';

      const latParam = req.query.lat !== undefined ? Number(req.query.lat) : NaN;
      const lngParam = req.query.lng !== undefined ? Number(req.query.lng) : NaN;
      const radiusKmParam = req.query.radiusKm !== undefined ? Number(req.query.radiusKm) : 0;
      const hasGeoFilter =
        isValidCoordinates(latParam, lngParam) &&
        Number.isFinite(radiusKmParam) &&
        radiusKmParam > 0;

      const filtered = items.filter((item) => {
        if (!isAdmin && item.status === 'Rejected' && item.userId !== req.user?.sub) {
          return false;
        }
        if (mineOnly) {
          if (!req.user || req.user.sub !== item.userId) return false;
        }
        if (reportType && (reportType === 'lost' || reportType === 'found')) {
          if (item.reportType !== reportType) return false;
        }
        if (category && category !== 'All' && item.category !== category) return false;
        if (dateFilter && item.date !== dateFilter) return false;
        if (locationFilter && !item.location.toLowerCase().includes(locationFilter)) return false;
        if (hasGeoFilter) {
          if (haversineKm(latParam, lngParam, item.latitude, item.longitude) > radiusKmParam) {
            return false;
          }
        }
        if (search) {
          const hay = `${item.itemName} ${item.description} ${item.color} ${item.brand || ''} ${item.location} ${item.category} ${item.reportId}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

      const total = filtered.length;
      const page = req.query.page ? Math.max(1, Math.floor(Number(req.query.page) || 1)) : 1;
      const limit = req.query.limit
        ? Math.max(1, Math.min(100, Math.floor(Number(req.query.limit) || 20)))
        : 0;

      const paged = limit > 0 ? filtered.slice((page - 1) * limit, page * limit) : filtered;

      res.json({
        items: paged.map((item) => redactItemForViewer(item, req.user)),
        total,
        page,
        totalPages: limit > 0 ? Math.max(1, Math.ceil(total / limit)) : 1,
      });
    } catch (err) {
      console.error('List items error:', err);
      res.status(500).json({ error: 'Failed to load items.' });
    }
  });

  app.get('/api/items/:id', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const item = await store.findItemById(String(req.params.id));
      if (!item) {
        res.status(404).json({ error: 'Report not found.' });
        return;
      }
      const isOwnerOrAdmin =
        req.user?.role === 'admin' || req.user?.sub === item.userId;
      if (item.status === 'Rejected' && !isOwnerOrAdmin) {
        res.status(404).json({ error: 'Report not found.' });
        return;
      }
      res.json({ item: redactItemForViewer(item, req.user) });
    } catch (err) {
      console.error('Get item error:', err);
      res.status(500).json({ error: 'Failed to load report.' });
    }
  });

  app.post('/api/items', requireAuth, apiWriteLimiter, async (req: AuthenticatedRequest, res) => {
    try {
      const reportType =
        req.body?.reportType === 'found'
          ? 'found'
          : req.body?.reportType === 'lost'
            ? 'lost'
            : null;
      if (!reportType) {
        res.status(400).json({ error: 'Report type must be lost or found.' });
        return;
      }

      const itemName = sanitizeString(req.body?.itemName, 120);
      const category = sanitizeString(req.body?.category, 60) as ItemCategory;
      const description = sanitizeString(req.body?.description, 1200);
      const color = sanitizeString(req.body?.color, 50);
      const brand = sanitizeString(req.body?.brand, 60) || undefined;
      const date = sanitizeString(req.body?.date, 20);
      const time = sanitizeString(req.body?.time, 20);
      const location = sanitizeString(req.body?.location, 160);
      const contactInfo = sanitizeString(req.body?.contactInfo, 160);
      const latitude = Number(req.body?.latitude);
      const longitude = Number(req.body?.longitude);

      if (!itemName || itemName.length < 2) {
        res.status(400).json({ error: 'Item name is required.' });
        return;
      }
      if (!ITEM_CATEGORIES.includes(category)) {
        res.status(400).json({ error: 'Please select a valid item category.' });
        return;
      }
      if (!description || description.length < 10) {
        res.status(400).json({ error: 'Please provide a description of at least 10 characters.' });
        return;
      }
      if (!color) {
        res.status(400).json({ error: 'Item color is required.' });
        return;
      }
      if (!date || !isValidIsoDate(date) || !time) {
        res.status(400).json({ error: 'Valid date (YYYY-MM-DD) and approximate time are required.' });
        return;
      }
      if (!location || !isValidCoordinates(latitude, longitude)) {
        res.status(400).json({ error: 'Please provide a valid location and map coordinates.' });
        return;
      }
      if (!contactInfo) {
        res.status(400).json({ error: 'Contact information is required.' });
        return;
      }

      const imgCheck = validateImageUrl(req.body?.imageUrl);
      if (!imgCheck.valid) {
        res.status(400).json({ error: imgCheck.error });
        return;
      }

      const aiVisualSummary = await analyzeUploadedItemImage(imgCheck.sanitized);

      const created = await store.createItem({
        reportId: generateReportId(reportType),
        userId: req.user!.sub,
        reporterName: req.user!.name,
        reportType,
        itemName,
        category,
        description,
        color,
        brand,
        imageUrl: imgCheck.sanitized,
        aiVisualSummary,
        date,
        time,
        location,
        latitude,
        longitude,
        contactInfo,
        status: 'New',
      });

      const matches = await runMatchingForItem(created);
      const freshItem = (await store.findItemById(created.id)) || created;

      res.status(201).json({
        item: freshItem,
        matchesFound: matches.length,
        matches,
      });
    } catch (err) {
      console.error('Create item error:', err);
      res.status(500).json({ error: 'Failed to submit report.' });
    }
  });

  app.patch('/api/items/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const existing = await store.findItemById(String(req.params.id));
      if (!existing) {
        res.status(404).json({ error: 'Report not found.' });
        return;
      }
      if (existing.userId !== req.user!.sub && req.user!.role !== 'admin') {
        res.status(403).json({ error: 'You can only edit your own reports.' });
        return;
      }

      const updates: Partial<ItemRecord> = {};
      if (req.body?.itemName !== undefined) {
        const cleanName = sanitizeString(req.body.itemName, 120);
        if (cleanName.length < 2) {
          res.status(400).json({ error: 'Item name must be at least 2 characters.' });
          return;
        }
        updates.itemName = cleanName;
      }
      if (req.body?.description !== undefined) {
        const cleanDesc = sanitizeString(req.body.description, 1200);
        if (cleanDesc.length < 10) {
          res.status(400).json({ error: 'Description must be at least 10 characters.' });
          return;
        }
        updates.description = cleanDesc;
      }
      if (req.body?.color !== undefined) {
        const cleanColor = sanitizeString(req.body.color, 50);
        if (!cleanColor) {
          res.status(400).json({ error: 'Color cannot be empty.' });
          return;
        }
        updates.color = cleanColor;
      }
      if (req.body?.brand !== undefined) {
        updates.brand = sanitizeString(req.body.brand, 60) || undefined;
      }
      if (req.body?.location !== undefined) {
        const cleanLoc = sanitizeString(req.body.location, 160);
        if (!cleanLoc) {
          res.status(400).json({ error: 'Location cannot be empty.' });
          return;
        }
        updates.location = cleanLoc;
      }
      if (req.body?.contactInfo !== undefined) {
        const cleanContact = sanitizeString(req.body.contactInfo, 160);
        if (!cleanContact) {
          res.status(400).json({ error: 'Contact info cannot be empty.' });
          return;
        }
        updates.contactInfo = cleanContact;
      }
      if (req.body?.category !== undefined) {
        const cleanCategory = sanitizeString(req.body.category, 60) as ItemCategory;
        if (!ITEM_CATEGORIES.includes(cleanCategory)) {
          res.status(400).json({ error: 'Invalid item category.' });
          return;
        }
        updates.category = cleanCategory;
      }

      const updated = await store.updateItem(existing.id, updates);
      if (updated) {
        await runMatchingForItem(updated);
      }
      res.json({ item: updated });
    } catch (err) {
      console.error('Update item error:', err);
      res.status(500).json({ error: 'Failed to update report.' });
    }
  });

  app.delete('/api/items/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const existing = await store.findItemById(String(req.params.id));
      if (!existing) {
        res.status(404).json({ error: 'Report not found.' });
        return;
      }
      if (existing.userId !== req.user!.sub && req.user!.role !== 'admin') {
        res.status(403).json({ error: 'You do not have permission to delete this report.' });
        return;
      }
      await store.deleteItem(existing.id);
      res.json({ deleted: true });
    } catch (err) {
      console.error('Delete item error:', err);
      res.status(500).json({ error: 'Failed to delete report.' });
    }
  });

  // --- AI Matches API ---
  app.get('/api/matches', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const matches = await store.listMatches();
      const items = await store.listItems();
      const itemMap = new Map(items.map((i) => [i.id, i]));
      const mineOnly = req.query.mine === 'true';

      const enriched = matches
        .filter((m) => m.status !== 'Dismissed')
        .map((m) => {
          const lost = itemMap.get(m.lostItemId);
          const found = itemMap.get(m.foundItemId);
          return {
            ...m,
            lostItem: lost ? redactItemForViewer(lost, req.user) : undefined,
            foundItem: found ? redactItemForViewer(found, req.user) : undefined,
          };
        })
        .filter((m) => m.lostItem && m.foundItem)
        .filter((m) => {
          if (!mineOnly) return true;
          if (!req.user) return false;
          return m.lostItem?.userId === req.user.sub || m.foundItem?.userId === req.user.sub;
        });

      res.json({ matches: enriched });
    } catch (err) {
      console.error('List matches error:', err);
      res.status(500).json({ error: 'Failed to load AI matches.' });
    }
  });

  app.post('/api/matches/run', requireAuth, apiWriteLimiter, async (_req, res) => {
    try {
      const matches = await runFullMatchSweep();
      res.json({ processed: matches.length });
    } catch (err) {
      console.error('Run match sweep error:', err);
      res.status(500).json({ error: 'Failed to run matching sweep.' });
    }
  });

  app.post(
    '/api/matches/:id/report-incorrect',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const match = await store.findMatchById(String(req.params.id));
        if (!match) {
          res.status(404).json({ error: 'Match not found.' });
          return;
        }
        const reporters = Array.from(new Set([...match.reportedIncorrectBy, req.user!.sub]));
        const lost = await store.findItemById(match.lostItemId);
        const found = await store.findItemById(match.foundItemId);
        const isInvolvedOrAdmin =
          req.user!.role === 'admin' ||
          lost?.userId === req.user!.sub ||
          found?.userId === req.user!.sub;

        const updated = await store.updateMatch(match.id, {
          reportedIncorrectBy: reporters,
          status: isInvolvedOrAdmin ? 'Dismissed' : match.status,
        });
        res.json({ match: updated });
      } catch (err) {
        console.error('Report incorrect match error:', err);
        res.status(500).json({ error: 'Failed to report incorrect match.' });
      }
    }
  );

  // --- Respond / Contact about Item or Match ---
  app.post('/api/inquiries', requireAuth, apiWriteLimiter, async (req: AuthenticatedRequest, res) => {
    try {
      const itemId = sanitizeString(req.body?.itemId, 80);
      const matchId = sanitizeString(req.body?.matchId, 80) || undefined;
      const message = sanitizeString(req.body?.message, 600);
      const contactShare = sanitizeString(req.body?.contactShare, 120) || req.user!.email;

      if (!itemId || !message || message.length < 5) {
        res.status(400).json({ error: 'Please include a helpful message (at least 5 characters).' });
        return;
      }

      const item = await store.findItemById(itemId);
      if (!item) {
        res.status(404).json({ error: 'Item not found.' });
        return;
      }

      const inquiry = await store.createInquiry({
        itemId,
        matchId,
        fromUserId: req.user!.sub,
        fromName: req.user!.name,
        toUserId: item.userId,
        message,
        contactShare,
      });

      await emitNotification({
        userId: item.userId,
        title: `New Response on ${item.itemName}`,
        message: `${req.user!.name} sent a message: "${message.slice(0, 110)}" (Contact: ${contactShare})`,
        type: 'response',
        relatedItemId: item.id,
        relatedMatchId: matchId,
      });

      res.status(201).json({ inquiry });
    } catch (err) {
      console.error('Create inquiry error:', err);
      res.status(500).json({ error: 'Failed to send response.' });
    }
  });

  app.get('/api/inquiries', requireAuth, async (req: AuthenticatedRequest, res) => {
    const inquiries = await store.listInquiriesForUser(req.user!.sub);
    res.json({ inquiries });
  });

  // --- Notifications & SSE Stream ---
  app.get('/api/notifications', requireAuth, async (req: AuthenticatedRequest, res) => {
    const notifications = await store.listNotificationsForUser(req.user!.sub);
    res.json({ notifications });
  });

  app.post('/api/notifications/stream-ticket', requireAuth, (req: AuthenticatedRequest, res) => {
    const ticket = signStreamTicket(req.user!);
    res.json({ ticket });
  });

  app.get('/api/notifications/stream', requireStreamAuth, (req: AuthenticatedRequest, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const unregister = registerNotificationStream(req.user!.sub, res);
    req.on('close', () => {
      unregister();
    });
  });

  app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res) => {
    const updated = await store.markNotificationRead(String(req.params.id), req.user!.sub);
    if (!updated) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    res.json({ notification: updated });
  });

  app.post('/api/notifications/read-all', requireAuth, async (req: AuthenticatedRequest, res) => {
    await store.markAllNotificationsRead(req.user!.sub);
    res.json({ ok: true });
  });

  app.delete('/api/notifications', requireAuth, async (req: AuthenticatedRequest, res) => {
    await store.clearNotifications(req.user!.sub);
    res.json({ ok: true });
  });

  // --- Admin Protected Routes ---
  app.patch('/api/admin/items/:id/status', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const status = req.body?.status as ItemStatus;
      const allowed: ItemStatus[] = ['New', 'Waiting', 'Matched', 'Returned', 'Rejected'];
      if (!allowed.includes(status)) {
        res.status(400).json({ error: 'Invalid status value.' });
        return;
      }
      const existing = await store.findItemById(String(req.params.id));
      if (!existing) {
        res.status(404).json({ error: 'Item not found.' });
        return;
      }

      const updated = await store.updateItem(existing.id, { status });
      await emitNotification({
        userId: existing.userId,
        title: status === 'Returned' ? 'Item Marked as Returned!' : `Report Status: ${status}`,
        message:
          status === 'Returned'
            ? `Great news! Your report "${existing.itemName}" has been marked as successfully returned.`
            : `An admin updated the status of "${existing.itemName}" to ${status}.`,
        type: status === 'Returned' ? 'returned' : 'status',
        relatedItemId: existing.id,
      });

      res.json({ item: updated });
    } catch (err) {
      console.error('Admin status update error:', err);
      res.status(500).json({ error: 'Failed to update report status.' });
    }
  });

  app.post('/api/admin/matches/:id/return', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const match = await store.findMatchById(String(req.params.id));
      if (!match) {
        res.status(404).json({ error: 'Match not found.' });
        return;
      }

      const updatedMatch = await store.updateMatch(match.id, { status: 'Returned' });
      const lost = await store.updateItem(match.lostItemId, { status: 'Returned' });
      const found = await store.updateItem(match.foundItemId, { status: 'Returned' });

      if (lost) {
        await emitNotification({
          userId: lost.userId,
          title: 'Item Successfully Returned!',
          message: `Your lost item "${lost.itemName}" has been verified as returned. Thank you for using RECLAIM AI!`,
          type: 'returned',
          relatedItemId: lost.id,
          relatedMatchId: match.id,
        });
      }
      if (found && found.userId !== lost?.userId) {
        await emitNotification({
          userId: found.userId,
          title: 'Recovery Complete!',
          message: `The "${found.itemName}" you found has been returned to its owner. Thank you for helping!`,
          type: 'returned',
          relatedItemId: found.id,
          relatedMatchId: match.id,
        });
      }

      res.json({ match: updatedMatch, lost, found });
    } catch (err) {
      console.error('Admin confirm return error:', err);
      res.status(500).json({ error: 'Failed to mark match as returned.' });
    }
  });

  app.patch('/api/admin/weights', requireAdmin, (req, res) => {
    const weights = updateMatchingWeights(req.body || {});
    res.json({ weights });
  });

  // Unknown API route handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Safe error handler (handles malformed JSON and CORS errors cleanly without leaking stack traces)
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    if (err?.message === 'Not allowed by CORS policy') {
      res.status(403).json({ error: 'Origin not allowed.' });
      return;
    }
    console.error('Unhandled API error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
