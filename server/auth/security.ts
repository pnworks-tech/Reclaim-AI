import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { getJwtSecret } from '../config.ts';
import type { UserRole } from '../../src/types/reclaim.ts';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  purpose?: 'session' | 'sse';
  exp?: number;
  iat?: number;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

const BCRYPT_ROUNDS = 10;

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, BCRYPT_ROUNDS);
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash) return false;
  // Support bcrypt hashes ($2a$, $2b$, $2y$)
  if (storedHash.startsWith('$2')) {
    try {
      return bcrypt.compareSync(password, storedHash);
    } catch {
      return false;
    }
  }
  // Backward-compatible scrypt verification for pre-existing local demo records
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const original = Buffer.from(originalHex, 'hex');
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  } catch {
    return false;
  }
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function signAuthToken(user: {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      purpose: 'session',
    },
    getJwtSecret(),
    { algorithm: 'HS256', expiresIn: '7d' }
  );
}

export function signStreamTicket(user: AuthTokenPayload): string {
  return jwt.sign(
    {
      sub: user.sub,
      email: user.email,
      name: user.name,
      role: user.role,
      purpose: 'sse',
    },
    getJwtSecret(),
    { algorithm: 'HS256', expiresIn: '60s' }
  );
}

export function verifyAuthToken(token: string, expectedPurpose: 'session' | 'sse' = 'session'): AuthTokenPayload | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
    }) as AuthTokenPayload;
    if (!decoded || !decoded.sub) {
      return null;
    }
    const tokenPurpose = decoded.purpose || 'session';
    if (expectedPurpose === 'session' && tokenPurpose !== 'session') {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    return token || null;
  }
  return null;
}

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (token) {
    const payload = verifyAuthToken(token, 'session');
    if (payload) {
      req.user = payload;
    }
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const payload = verifyAuthToken(token, 'session');
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.user = payload;
  next();
}

export function requireStreamAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const bearer = extractBearerToken(req);
  if (bearer) {
    const payload = verifyAuthToken(bearer, 'session');
    if (payload) {
      req.user = payload;
      next();
      return;
    }
  }
  const ticket = typeof req.query.ticket === 'string' ? req.query.ticket.trim() : '';
  if (ticket) {
    const payload = verifyAuthToken(ticket, 'sse');
    if (payload) {
      req.user = payload;
      next();
      return;
    }
  }
  res.status(401).json({ error: 'Valid stream ticket or authorization header required.' });
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }
    next();
  });
}

export function sanitizeString(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function isValidCoordinates(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

export function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

const SAFE_DATA_IMAGE_REGEX = /^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=]+)$/i;
const SAFE_LOCAL_ASSET_REGEX = /^\/src\/assets\/images\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/i;

function hasValidImageMagicBytes(mimeSubtype: string, base64Data: string): boolean {
  if (base64Data.length < 16) return false;
  const sample = Buffer.from(base64Data.slice(0, 32), 'base64');
  if (sample.length < 4) return false;

  const sub = mimeSubtype.toLowerCase();
  if (sub === 'jpeg' || sub === 'jpg') {
    return sample[0] === 0xff && sample[1] === 0xd8 && sample[2] === 0xff;
  }
  if (sub === 'png') {
    return sample[0] === 0x89 && sample[1] === 0x50 && sample[2] === 0x4e && sample[3] === 0x47;
  }
  if (sub === 'gif') {
    return (
      sample[0] === 0x47 &&
      sample[1] === 0x49 &&
      sample[2] === 0x46 &&
      sample[3] === 0x38
    );
  }
  if (sub === 'webp') {
    return (
      sample.length >= 12 &&
      sample.subarray(0, 4).toString('ascii') === 'RIFF' &&
      sample.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export function validateImageUrl(value: unknown): { valid: boolean; sanitized?: string; error?: string } {
  if (value === undefined || value === null || value === '') {
    return { valid: true, sanitized: undefined };
  }
  if (typeof value !== 'string') {
    return { valid: false, error: 'Invalid image format.' };
  }
  const trimmed = value.trim();
  if (SAFE_LOCAL_ASSET_REGEX.test(trimmed) && !trimmed.includes('..')) {
    return { valid: true, sanitized: trimmed };
  }
  const match = SAFE_DATA_IMAGE_REGEX.exec(trimmed);
  if (!match) {
    return { valid: false, error: 'Only JPEG, PNG, WEBP, or GIF image uploads are permitted.' };
  }
  // Base64 size check (~5MB binary => ~6.8MB base64)
  if (trimmed.length > 7_000_000) {
    return { valid: false, error: 'Image size must be under 5MB.' };
  }
  const [, subtype, b64] = match;
  if (!hasValidImageMagicBytes(subtype, b64)) {
    return { valid: false, error: 'Image content does not match a valid JPEG, PNG, WEBP, or GIF file.' };
  }
  return { valid: true, sanitized: trimmed };
}
