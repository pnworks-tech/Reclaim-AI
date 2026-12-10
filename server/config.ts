import crypto from 'crypto';
import type { MatchingWeights } from '../src/types/reclaim.ts';

// Ephemeral in-memory fallback signing key if JWT_SECRET is not set in env
const EPHEMERAL_JWT_SECRET = crypto.randomBytes(32).toString('hex');

export function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_JWT_SECRET;
}

export function getGeminiApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return undefined;
  }
  return key;
}

export function getMongoUri(): string | undefined {
  const uri = process.env.MONGODB_URI?.trim();
  return uri && uri.length > 0 ? uri : undefined;
}

export function getAdminPasscodeEnv(): string | undefined {
  const code = process.env.ADMIN_PASSCODE?.trim();
  return code && code.length > 0 ? code : undefined;
}

function parseWeight(val: string | undefined, fallback: number): number {
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 && num <= 100 ? num : fallback;
}

let runtimeWeights: MatchingWeights = {
  image: parseWeight(process.env.AI_WEIGHT_IMAGE, 35),
  text: parseWeight(process.env.AI_WEIGHT_TEXT, 25),
  category: parseWeight(process.env.AI_WEIGHT_CATEGORY, 15),
  location: parseWeight(process.env.AI_WEIGHT_LOCATION, 15),
  datetime: parseWeight(process.env.AI_WEIGHT_DATETIME, 10),
};

export function getMatchingWeights(): MatchingWeights {
  return { ...runtimeWeights };
}

export function updateMatchingWeights(next: Partial<MatchingWeights>): MatchingWeights {
  runtimeWeights = {
    image: next.image !== undefined ? Math.max(0, Math.min(100, Number(next.image))) : runtimeWeights.image,
    text: next.text !== undefined ? Math.max(0, Math.min(100, Number(next.text))) : runtimeWeights.text,
    category: next.category !== undefined ? Math.max(0, Math.min(100, Number(next.category))) : runtimeWeights.category,
    location: next.location !== undefined ? Math.max(0, Math.min(100, Number(next.location))) : runtimeWeights.location,
    datetime: next.datetime !== undefined ? Math.max(0, Math.min(100, Number(next.datetime))) : runtimeWeights.datetime,
  };
  return { ...runtimeWeights };
}
