import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { getMongoUri } from '../config.ts';
import { hashPassword } from '../auth/security.ts';
import {
  ItemModel,
  MatchModel,
  NotificationModel,
  InquiryModel,
  UserModel,
} from './models.ts';
import type {
  InquiryRecord,
  ItemCategory,
  ItemRecord,
  ItemStatus,
  MatchRecord,
  MatchStatus,
  NotificationRecord,
  PlatformStats,
  UserProfile,
  UserRole,
} from '../../src/types/reclaim.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

interface LocalDbFile {
  users: StoredUser[];
  items: ItemRecord[];
  matches: MatchRecord[];
  notifications: NotificationRecord[];
  inquiries: InquiryRecord[];
}

const DEFAULT_DATA_DIR = path.resolve(process.cwd(), '.data');
const DEFAULT_LOCAL_DB_PATH = path.join(DEFAULT_DATA_DIR, 'reclaim-db.json');

let customDbPath: string | null = null;
let dbMode: 'mongodb' | 'local-demo' = 'local-demo';
let localDb: LocalDbFile = {
  users: [],
  items: [],
  matches: [],
  notifications: [],
  inquiries: [],
};

function getLocalDbPath(): string {
  if (customDbPath) return customDbPath;
  if (process.env.RECLAIM_DB_PATH) return path.resolve(process.env.RECLAIM_DB_PATH);
  return DEFAULT_LOCAL_DB_PATH;
}

export function configureTestStore(options?: { dbPath?: string | null; seed?: boolean }): void {
  dbMode = 'local-demo';
  if (options?.dbPath !== undefined) {
    customDbPath = options.dbPath;
  }
  if (options?.seed) {
    localDb = buildSeedData();
  } else {
    localDb = {
      users: [],
      items: [],
      matches: [],
      notifications: [],
      inquiries: [],
    };
  }
  if (customDbPath !== ':memory:') {
    saveLocalDb();
  }
}

function createId(): string {
  return crypto.randomUUID();
}

export function generateReportId(type: 'lost' | 'found'): string {
  const prefix = type === 'lost' ? 'REC-L' : 'REC-F';
  const code = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${code}`;
}

function saveLocalDb(): void {
  const targetPath = getLocalDbPath();
  if (targetPath === ':memory:') return;
  try {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(targetPath, JSON.stringify(localDb, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist local demo database:', err);
  }
}

export function buildSeedData(): LocalDbFile {
  const now = Date.now();
  const isoDay = (daysAgo: number) => new Date(now - daysAgo * 86400_000).toISOString().slice(0, 10);
  const isoTimestamp = (hoursAgo: number) => new Date(now - hoursAgo * 3600_000).toISOString();

  const alexId = 'demo-user-alex';
  const mayaId = 'demo-user-maya';
  const samId = 'demo-user-sam';

  const users: StoredUser[] = [
    {
      id: alexId,
      name: 'Alex Chen',
      email: 'alex@campus.edu',
      passwordHash: hashPassword('StudentDemo2026!'),
      role: 'user',
      campusId: 'STU-2026-419',
      phone: '(555) 234-8910',
      createdAt: isoTimestamp(240),
    },
    {
      id: mayaId,
      name: 'Maya Patel',
      email: 'maya@campus.edu',
      passwordHash: hashPassword('StudentDemo2026!'),
      role: 'user',
      campusId: 'STU-2026-882',
      phone: '(555) 892-3104',
      createdAt: isoTimestamp(200),
    },
    {
      id: samId,
      name: 'Sam Rivera',
      email: 'sam@campus.edu',
      passwordHash: hashPassword('StudentDemo2026!'),
      role: 'user',
      campusId: 'STU-2026-105',
      phone: '(555) 441-7720',
      createdAt: isoTimestamp(180),
    },
  ];

  const items: ItemRecord[] = [
    {
      id: 'item-lost-wallet-1',
      reportId: 'REC-L-8A14F2',
      userId: alexId,
      reporterName: 'Alex Chen',
      reportType: 'lost',
      itemName: 'Black Leather Bifold Wallet',
      category: 'Wallets and Money',
      description:
        'Black leather bifold wallet with a small red stitched shield emblem on the front corner. Contains student ID and metro pass.',
      color: 'Black',
      brand: 'Urban Leather',
      imageUrl: '/src/assets/images/sample_black_wallet_1796883691425.jpg',
      date: isoDay(1),
      time: '14:30',
      location: 'Main Campus Library, 2nd Floor',
      latitude: 37.8722,
      longitude: -122.2595,
      contactInfo: 'alex@campus.edu · (555) 234-8910',
      status: 'Matched',
      createdAt: isoTimestamp(26),
    },
    {
      id: 'item-found-wallet-1',
      reportId: 'REC-F-3C92B1',
      userId: mayaId,
      reporterName: 'Maya Patel',
      reportType: 'found',
      itemName: 'Dark Black Wallet with Red Emblem',
      category: 'Wallets and Money',
      description:
        'Found a dark black leather wallet with a red mark on the front near the quiet study tables in the library.',
      color: 'Black',
      brand: 'Unknown',
      imageUrl: '/src/assets/images/sample_black_wallet_1796883691425.jpg',
      date: isoDay(1),
      time: '16:15',
      location: 'Main Campus Library Study Wing',
      latitude: 37.8724,
      longitude: -122.2593,
      contactInfo: 'maya@campus.edu · Front Desk Dropoff',
      status: 'Matched',
      createdAt: isoTimestamp(22),
    },
    {
      id: 'item-lost-laptop-1',
      reportId: 'REC-L-7E21D4',
      userId: samId,
      reporterName: 'Sam Rivera',
      reportType: 'lost',
      itemName: 'Silver 14-inch Laptop with Purple Sticker',
      category: 'Electronics',
      description:
        'Silver aluminum 14-inch laptop with a geometric purple sticker on the bottom-left lid corner. Left after afternoon seminar.',
      color: 'Silver',
      brand: 'Apple MacBook',
      imageUrl: '/src/assets/images/sample_silver_laptop_1796883692524.jpg',
      date: isoDay(2),
      time: '17:00',
      location: 'Engineering Lecture Hall 204',
      latitude: 37.8744,
      longitude: -122.2582,
      contactInfo: 'sam@campus.edu',
      status: 'Waiting',
      createdAt: isoTimestamp(44),
    },
    {
      id: 'item-found-laptop-1',
      reportId: 'REC-F-9F10A8',
      userId: alexId,
      reporterName: 'Alex Chen',
      reportType: 'found',
      itemName: 'Silver Aluminum Laptop',
      category: 'Electronics',
      description:
        'Turned in a silver laptop with a purple geometric decal to the library reception desk.',
      color: 'Silver',
      brand: 'Apple',
      imageUrl: '/src/assets/images/sample_silver_laptop_1796883692524.jpg',
      date: isoDay(2),
      time: '18:20',
      location: 'Main Campus Library Desk',
      latitude: 37.8725,
      longitude: -122.2591,
      contactInfo: 'alex@campus.edu',
      status: 'Matched',
      createdAt: isoTimestamp(40),
    },
    {
      id: 'item-lost-backpack-1',
      reportId: 'REC-L-4D88C0',
      userId: mayaId,
      reporterName: 'Maya Patel',
      reportType: 'lost',
      itemName: 'Navy Blue Canvas Backpack',
      category: 'Bags',
      description:
        'Navy blue canvas backpack with brown leather zipper pulls, stainless water bottle in side pocket, and yellow luggage tag.',
      color: 'Navy Blue',
      brand: 'Herschel',
      imageUrl: '/src/assets/images/sample_blue_backpack_1796883693497.jpg',
      date: isoDay(3),
      time: '11:45',
      location: 'Central Quad Stone Bench',
      latitude: 37.8716,
      longitude: -122.2571,
      contactInfo: 'maya@campus.edu',
      status: 'Waiting',
      createdAt: isoTimestamp(68),
    },
    {
      id: 'item-found-earbuds-1',
      reportId: 'REC-F-5B29E7',
      userId: samId,
      reporterName: 'Sam Rivera',
      reportType: 'found',
      itemName: 'White Wireless Earbuds with Mint Case',
      category: 'Electronics',
      description:
        'White wireless earbuds charging case found next to a matte mint green silicone protective sleeve on a cafe table.',
      color: 'White / Mint Green',
      brand: 'AirPods',
      imageUrl: '/src/assets/images/sample_wireless_earbuds_1796883693183.jpg',
      date: isoDay(0),
      time: '10:15',
      location: 'Student Union Cafeteria',
      latitude: 37.8692,
      longitude: -122.2597,
      contactInfo: 'sam@campus.edu',
      status: 'New',
      createdAt: isoTimestamp(4),
    },
    {
      id: 'item-found-keys-1',
      reportId: 'REC-F-1A66C3',
      userId: alexId,
      reporterName: 'Alex Chen',
      reportType: 'found',
      itemName: 'Dorm Keys on Pink Woven Lanyard',
      category: 'Keys',
      description:
        'Set of 5 brass and silver dorm keys stamped A304 attached to a bright pink woven lanyard and black carabiner clip.',
      color: 'Pink / Brass',
      brand: 'Nite Ize Carabiner',
      imageUrl: '/src/assets/images/sample_student_keys_1796883692440.jpg',
      date: isoDay(4),
      time: '09:00',
      location: 'West Residence Commons',
      latitude: 37.8678,
      longitude: -122.2649,
      contactInfo: 'alex@campus.edu',
      status: 'Returned',
      createdAt: isoTimestamp(96),
    },
    {
      id: 'item-lost-keys-1',
      reportId: 'REC-L-6C77B9',
      userId: mayaId,
      reporterName: 'Maya Patel',
      reportType: 'lost',
      itemName: 'Pink Lanyard with Dorm Room Keys',
      category: 'Keys',
      description:
        'Lost my brass dorm keys on a hot pink fabric lanyard with a black metal carabiner near the residence hall walkway.',
      color: 'Pink',
      brand: 'Unknown',
      imageUrl: '/src/assets/images/sample_student_keys_1796883692440.jpg',
      date: isoDay(4),
      time: '08:30',
      location: 'West Residence Commons',
      latitude: 37.8679,
      longitude: -122.2647,
      contactInfo: 'maya@campus.edu',
      status: 'Returned',
      createdAt: isoTimestamp(98),
    },
  ];

  const matches: MatchRecord[] = [
    {
      id: 'match-wallet-demo-1',
      lostItemId: 'item-lost-wallet-1',
      foundItemId: 'item-found-wallet-1',
      overallScore: 93,
      imageScore: null,
      textScore: 89,
      categoryScore: 100,
      locationScore: 98,
      dateTimeScore: 92,
      availableSignals: ['text', 'category', 'location', 'datetime'],
      isAiPowered: false,
      aiEngineLabel: 'Local Heuristic (Demo Mode)',
      matchingReasons: [
        'Same category: Wallets and Money',
        'Matching color and emblem details (black wallet with red front mark)',
        'Reported within 30 meters at Main Campus Library',
        'Found 1 hour 45 minutes after reported loss',
      ],
      status: 'Pending',
      reportedIncorrectBy: [],
      createdAt: isoTimestamp(21),
    },
    {
      id: 'match-laptop-demo-1',
      lostItemId: 'item-lost-laptop-1',
      foundItemId: 'item-found-laptop-1',
      overallScore: 84,
      imageScore: null,
      textScore: 82,
      categoryScore: 100,
      locationScore: 76,
      dateTimeScore: 88,
      availableSignals: ['text', 'category', 'location', 'datetime'],
      isAiPowered: false,
      aiEngineLabel: 'Local Heuristic (Demo Mode)',
      matchingReasons: [
        'Same category: Electronics',
        'Both mention silver aluminum laptop with purple geometric sticker',
        'Reported within 250 meters on campus',
        'Same date reported within 80 minutes',
      ],
      status: 'Pending',
      reportedIncorrectBy: [],
      createdAt: isoTimestamp(39),
    },
    {
      id: 'match-keys-demo-1',
      lostItemId: 'item-lost-keys-1',
      foundItemId: 'item-found-keys-1',
      overallScore: 96,
      imageScore: null,
      textScore: 92,
      categoryScore: 100,
      locationScore: 99,
      dateTimeScore: 98,
      availableSignals: ['text', 'category', 'location', 'datetime'],
      isAiPowered: false,
      aiEngineLabel: 'Local Heuristic (Demo Mode)',
      matchingReasons: [
        'Same category: Keys',
        'Matching pink lanyard, brass dorm keys, and black carabiner',
        'Same location: West Residence Commons',
      ],
      status: 'Returned',
      reportedIncorrectBy: [],
      createdAt: isoTimestamp(95),
    },
  ];

  const notifications: NotificationRecord[] = [
    {
      id: 'notif-demo-1',
      userId: alexId,
      title: 'Possible Match Found!',
      message:
        'We found a dark black wallet with a red emblem near Main Campus Library (93% match). Check the AI Match Center to view details.',
      type: 'match',
      relatedItemId: 'item-lost-wallet-1',
      relatedMatchId: 'match-wallet-demo-1',
      isRead: false,
      createdAt: isoTimestamp(21),
    },
    {
      id: 'notif-demo-2',
      userId: samId,
      title: 'Strong Laptop Match Detected',
      message:
        'A silver laptop with a purple sticker was turned in at Main Campus Library Desk (84% match).',
      type: 'match',
      relatedItemId: 'item-lost-laptop-1',
      relatedMatchId: 'match-laptop-demo-1',
      isRead: false,
      createdAt: isoTimestamp(39),
    },
    {
      id: 'notif-demo-3',
      userId: mayaId,
      title: 'Item Successfully Returned',
      message: 'Your Pink Lanyard with Dorm Room Keys has been marked as returned!',
      type: 'returned',
      relatedItemId: 'item-lost-keys-1',
      relatedMatchId: 'match-keys-demo-1',
      isRead: true,
      createdAt: isoTimestamp(72),
    },
  ];

  return { users, items, matches, notifications, inquiries: [] };
}

export async function initDatabase(): Promise<'mongodb' | 'local-demo'> {
  const mongoUri = getMongoUri();
  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 4500 });
      dbMode = 'mongodb';
      console.log('Connected to MongoDB via Mongoose.');
      return dbMode;
    } catch (err) {
      console.warn('MongoDB connection failed; falling back to local persistent demo storage.', err);
    }
  }

  dbMode = 'local-demo';
  const dbPath = getLocalDbPath();
  if (dbPath !== ':memory:' && fs.existsSync(dbPath)) {
    try {
      const raw = fs.readFileSync(dbPath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<LocalDbFile>;
      localDb = {
        users: parsed.users || [],
        items: parsed.items || [],
        matches: parsed.matches || [],
        notifications: parsed.notifications || [],
        inquiries: parsed.inquiries || [],
      };
      if (localDb.items.length === 0) {
        localDb = buildSeedData();
        saveLocalDb();
      }
    } catch {
      localDb = buildSeedData();
      saveLocalDb();
    }
  } else {
    localDb = buildSeedData();
    saveLocalDb();
  }
  console.log('Running in Local Demo persistence mode (.data/reclaim-db.json).');
  return dbMode;
}

export function getDbMode(): 'mongodb' | 'local-demo' {
  return dbMode;
}

function mapUserDoc(doc: any): StoredUser {
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    passwordHash: doc.passwordHash,
    role: doc.role,
    campusId: doc.campusId,
    phone: doc.phone,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
  };
}

function mapItemDoc(doc: any): ItemRecord {
  return {
    id: String(doc._id),
    reportId: doc.reportId,
    userId: doc.userId,
    reporterName: doc.reporterName,
    reportType: doc.reportType,
    itemName: doc.itemName,
    category: doc.category as ItemCategory,
    description: doc.description,
    color: doc.color,
    brand: doc.brand,
    imageUrl: doc.imageUrl,
    aiVisualSummary: doc.aiVisualSummary,
    date: doc.date,
    time: doc.time,
    location: doc.location,
    latitude: doc.latitude,
    longitude: doc.longitude,
    contactInfo: doc.contactInfo,
    status: doc.status as ItemStatus,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
  };
}

function mapMatchDoc(doc: any): MatchRecord {
  return {
    id: String(doc._id),
    lostItemId: doc.lostItemId,
    foundItemId: doc.foundItemId,
    overallScore: doc.overallScore,
    imageScore: doc.imageScore ?? null,
    textScore: doc.textScore ?? null,
    categoryScore: doc.categoryScore ?? null,
    locationScore: doc.locationScore ?? null,
    dateTimeScore: doc.dateTimeScore ?? null,
    availableSignals: (doc.availableSignals || []) as any,
    isAiPowered: Boolean(doc.isAiPowered),
    aiEngineLabel: doc.aiEngineLabel || 'Local Heuristic (Demo Mode)',
    matchingReasons: doc.matchingReasons || [],
    status: doc.status as MatchStatus,
    reportedIncorrectBy: doc.reportedIncorrectBy || [],
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
  };
}

function mapNotificationDoc(doc: any): NotificationRecord {
  return {
    id: String(doc._id),
    userId: doc.userId,
    title: doc.title,
    message: doc.message,
    type: doc.type,
    relatedItemId: doc.relatedItemId,
    relatedMatchId: doc.relatedMatchId,
    isRead: Boolean(doc.isRead),
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
  };
}

function mapInquiryDoc(doc: any): InquiryRecord {
  return {
    id: String(doc._id),
    matchId: doc.matchId,
    itemId: doc.itemId,
    fromUserId: doc.fromUserId,
    fromName: doc.fromName,
    toUserId: doc.toUserId,
    message: doc.message,
    contactShare: doc.contactShare,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
  };
}

export const store = {
  async hasAnyAdmin(): Promise<boolean> {
    if (dbMode === 'mongodb') {
      const count = await UserModel.countDocuments({ role: 'admin' });
      return count > 0;
    }
    return localDb.users.some((u) => u.role === 'admin');
  },

  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const cleanEmail = email.toLowerCase().trim();
    if (dbMode === 'mongodb') {
      const doc = await UserModel.findOne({ email: cleanEmail }).lean();
      return doc ? mapUserDoc(doc) : null;
    }
    return localDb.users.find((u) => u.email.toLowerCase() === cleanEmail) || null;
  },

  async findUserById(id: string): Promise<StoredUser | null> {
    if (dbMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await UserModel.findById(id).lean();
      return doc ? mapUserDoc(doc) : null;
    }
    return localDb.users.find((u) => u.id === id) || null;
  },

  async createUser(input: {
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
    campusId?: string;
    phone?: string;
  }): Promise<StoredUser> {
    if (dbMode === 'mongodb') {
      const doc = await UserModel.create({
        ...input,
        email: input.email.toLowerCase().trim(),
      });
      return mapUserDoc(doc);
    }
    const created: StoredUser = {
      id: createId(),
      name: input.name,
      email: input.email.toLowerCase().trim(),
      passwordHash: input.passwordHash,
      role: input.role,
      campusId: input.campusId,
      phone: input.phone,
      createdAt: new Date().toISOString(),
    };
    localDb.users.push(created);
    saveLocalDb();
    return created;
  },

  async updateUserProfile(
    userId: string,
    updates: { name?: string; campusId?: string; phone?: string }
  ): Promise<StoredUser | null> {
    if (dbMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(userId)) return null;
      const doc = await UserModel.findByIdAndUpdate(
        userId,
        { $set: updates },
        { new: true }
      ).lean();
      return doc ? mapUserDoc(doc) : null;
    }
    const idx = localDb.users.findIndex((u) => u.id === userId);
    if (idx === -1) return null;
    localDb.users[idx] = { ...localDb.users[idx], ...updates };
    saveLocalDb();
    return localDb.users[idx];
  },

  async listItems(): Promise<ItemRecord[]> {
    if (dbMode === 'mongodb') {
      const docs = await ItemModel.find().sort({ createdAt: -1 }).lean();
      return docs.map(mapItemDoc);
    }
    return [...localDb.items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async findItemById(id: string): Promise<ItemRecord | null> {
    if (dbMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await ItemModel.findById(id).lean();
      return doc ? mapItemDoc(doc) : null;
    }
    return localDb.items.find((i) => i.id === id) || null;
  },

  async createItem(input: Omit<ItemRecord, 'id' | 'createdAt'>): Promise<ItemRecord> {
    if (dbMode === 'mongodb') {
      const doc = await ItemModel.create(input);
      return mapItemDoc(doc);
    }
    const created: ItemRecord = {
      ...input,
      id: createId(),
      createdAt: new Date().toISOString(),
    };
    localDb.items.unshift(created);
    saveLocalDb();
    return created;
  },

  async updateItem(
    id: string,
    updates: Partial<
      Pick<
        ItemRecord,
        | 'itemName'
        | 'category'
        | 'description'
        | 'color'
        | 'brand'
        | 'imageUrl'
        | 'aiVisualSummary'
        | 'date'
        | 'time'
        | 'location'
        | 'latitude'
        | 'longitude'
        | 'contactInfo'
        | 'status'
      >
    >
  ): Promise<ItemRecord | null> {
    if (dbMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await ItemModel.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
      return doc ? mapItemDoc(doc) : null;
    }
    const idx = localDb.items.findIndex((i) => i.id === id);
    if (idx === -1) return null;
    localDb.items[idx] = { ...localDb.items[idx], ...updates };
    saveLocalDb();
    return localDb.items[idx];
  },

  async deleteItem(id: string): Promise<boolean> {
    if (dbMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await ItemModel.findByIdAndDelete(id);
      if (!res) return false;
      await MatchModel.deleteMany({ $or: [{ lostItemId: id }, { foundItemId: id }] });
      return true;
    }
    const before = localDb.items.length;
    localDb.items = localDb.items.filter((i) => i.id !== id);
    localDb.matches = localDb.matches.filter((m) => m.lostItemId !== id && m.foundItemId !== id);
    saveLocalDb();
    return localDb.items.length < before;
  },

  async listMatches(): Promise<MatchRecord[]> {
    if (dbMode === 'mongodb') {
      const docs = await MatchModel.find().sort({ overallScore: -1, createdAt: -1 }).lean();
      return docs.map(mapMatchDoc);
    }
    return [...localDb.matches].sort(
      (a, b) => b.overallScore - a.overallScore || b.createdAt.localeCompare(a.createdAt)
    );
  },

  async findMatchById(id: string): Promise<MatchRecord | null> {
    if (dbMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await MatchModel.findById(id).lean();
      return doc ? mapMatchDoc(doc) : null;
    }
    return localDb.matches.find((m) => m.id === id) || null;
  },

  async upsertMatch(
    input: Omit<MatchRecord, 'id' | 'createdAt' | 'lostItem' | 'foundItem'>
  ): Promise<MatchRecord> {
    if (dbMode === 'mongodb') {
      const existing = await MatchModel.findOne({
        lostItemId: input.lostItemId,
        foundItemId: input.foundItemId,
      });
      if (existing) {
        existing.overallScore = input.overallScore;
        existing.imageScore = input.imageScore;
        existing.textScore = input.textScore;
        existing.categoryScore = input.categoryScore;
        existing.locationScore = input.locationScore;
        existing.dateTimeScore = input.dateTimeScore;
        existing.availableSignals = input.availableSignals;
        existing.isAiPowered = input.isAiPowered;
        existing.aiEngineLabel = input.aiEngineLabel;
        existing.matchingReasons = input.matchingReasons;
        await existing.save();
        return mapMatchDoc(existing);
      }
      const created = await MatchModel.create(input);
      return mapMatchDoc(created);
    }

    const idx = localDb.matches.findIndex(
      (m) => m.lostItemId === input.lostItemId && m.foundItemId === input.foundItemId
    );
    if (idx !== -1) {
      const existing = localDb.matches[idx];
      localDb.matches[idx] = {
        ...existing,
        overallScore: input.overallScore,
        imageScore: input.imageScore,
        textScore: input.textScore,
        categoryScore: input.categoryScore,
        locationScore: input.locationScore,
        dateTimeScore: input.dateTimeScore,
        availableSignals: input.availableSignals,
        isAiPowered: input.isAiPowered,
        aiEngineLabel: input.aiEngineLabel,
        matchingReasons: input.matchingReasons,
      };
      saveLocalDb();
      return localDb.matches[idx];
    }
    const created: MatchRecord = {
      ...input,
      id: createId(),
      createdAt: new Date().toISOString(),
    };
    localDb.matches.unshift(created);
    saveLocalDb();
    return created;
  },

  async updateMatch(
    id: string,
    updates: Partial<Pick<MatchRecord, 'status' | 'reportedIncorrectBy'>>
  ): Promise<MatchRecord | null> {
    if (dbMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await MatchModel.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
      return doc ? mapMatchDoc(doc) : null;
    }
    const idx = localDb.matches.findIndex((m) => m.id === id);
    if (idx === -1) return null;
    localDb.matches[idx] = { ...localDb.matches[idx], ...updates };
    saveLocalDb();
    return localDb.matches[idx];
  },

  async listNotificationsForUser(userId: string): Promise<NotificationRecord[]> {
    if (dbMode === 'mongodb') {
      const docs = await NotificationModel.find({ userId }).sort({ createdAt: -1 }).lean();
      return docs.map(mapNotificationDoc);
    }
    return localDb.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async hasMatchNotification(userId: string, relatedMatchId: string): Promise<boolean> {
    if (dbMode === 'mongodb') {
      const count = await NotificationModel.countDocuments({
        userId,
        relatedMatchId,
        type: 'match',
      });
      return count > 0;
    }
    return localDb.notifications.some(
      (n) => n.userId === userId && n.relatedMatchId === relatedMatchId && n.type === 'match'
    );
  },

  async createNotification(
    input: Omit<NotificationRecord, 'id' | 'createdAt' | 'isRead'>
  ): Promise<NotificationRecord> {
    if (dbMode === 'mongodb') {
      const doc = await NotificationModel.create({ ...input, isRead: false });
      return mapNotificationDoc(doc);
    }
    const created: NotificationRecord = {
      ...input,
      id: createId(),
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    localDb.notifications.unshift(created);
    saveLocalDb();
    return created;
  },

  async markNotificationRead(id: string, userId: string): Promise<NotificationRecord | null> {
    if (dbMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await NotificationModel.findOneAndUpdate(
        { _id: id, userId },
        { $set: { isRead: true } },
        { new: true }
      ).lean();
      return doc ? mapNotificationDoc(doc) : null;
    }
    const idx = localDb.notifications.findIndex((n) => n.id === id && n.userId === userId);
    if (idx === -1) return null;
    localDb.notifications[idx].isRead = true;
    saveLocalDb();
    return localDb.notifications[idx];
  },

  async markAllNotificationsRead(userId: string): Promise<void> {
    if (dbMode === 'mongodb') {
      await NotificationModel.updateMany({ userId, isRead: false }, { $set: { isRead: true } });
      return;
    }
    localDb.notifications.forEach((n) => {
      if (n.userId === userId) n.isRead = true;
    });
    saveLocalDb();
  },

  async clearNotifications(userId: string): Promise<void> {
    if (dbMode === 'mongodb') {
      await NotificationModel.deleteMany({ userId });
      return;
    }
    localDb.notifications = localDb.notifications.filter((n) => n.userId !== userId);
    saveLocalDb();
  },

  async createInquiry(input: Omit<InquiryRecord, 'id' | 'createdAt'>): Promise<InquiryRecord> {
    if (dbMode === 'mongodb') {
      const doc = await InquiryModel.create(input);
      return mapInquiryDoc(doc);
    }
    const created: InquiryRecord = {
      ...input,
      id: createId(),
      createdAt: new Date().toISOString(),
    };
    localDb.inquiries.unshift(created);
    saveLocalDb();
    return created;
  },

  async listInquiriesForUser(userId: string): Promise<InquiryRecord[]> {
    if (dbMode === 'mongodb') {
      const docs = await InquiryModel.find({
        $or: [{ fromUserId: userId }, { toUserId: userId }],
      })
        .sort({ createdAt: -1 })
        .lean();
      return docs.map(mapInquiryDoc);
    }
    return localDb.inquiries
      .filter((inq) => inq.fromUserId === userId || inq.toUserId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getStats(): Promise<PlatformStats> {
    if (dbMode === 'mongodb') {
      const [
        totalReports,
        itemsWaiting,
        itemsReturned,
        newReports,
        potentialMatches,
        highConfidenceMatches,
      ] = await Promise.all([
        ItemModel.countDocuments({ status: { $ne: 'Rejected' } }),
        ItemModel.countDocuments({ status: { $in: ['Waiting', 'Matched'] } }),
        ItemModel.countDocuments({ status: 'Returned' }),
        ItemModel.countDocuments({ status: 'New' }),
        MatchModel.countDocuments({ overallScore: { $gte: 50 }, status: { $ne: 'Dismissed' } }),
        MatchModel.countDocuments({ overallScore: { $gte: 70 }, status: { $ne: 'Dismissed' } }),
      ]);
      return {
        totalReports,
        itemsWaiting,
        itemsReturned,
        newReports,
        potentialMatches,
        highConfidenceMatches,
        isDemoData: false,
      };
    }

    const activeItems = localDb.items.filter((i) => i.status !== 'Rejected');
    return {
      totalReports: activeItems.length,
      itemsWaiting: activeItems.filter((i) => i.status === 'Waiting' || i.status === 'Matched').length,
      itemsReturned: activeItems.filter((i) => i.status === 'Returned').length,
      newReports: activeItems.filter((i) => i.status === 'New').length,
      potentialMatches: localDb.matches.filter((m) => m.overallScore >= 50 && m.status !== 'Dismissed').length,
      highConfidenceMatches: localDb.matches.filter((m) => m.overallScore >= 70 && m.status !== 'Dismissed').length,
      isDemoData: true,
    };
  },
};
