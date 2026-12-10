import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';
import { getGeminiApiKey, getMatchingWeights } from '../config.ts';
import { isValidCoordinates, isValidIsoDate } from '../auth/security.ts';
import { store } from '../db/store.ts';
import { emitNotification } from '../notifications/hub.ts';
import type {
  ItemRecord,
  MatchRecord,
  MatchingWeights,
  SignalName,
} from '../../src/types/reclaim.ts';

export interface SignalComparisonResult {
  imageScore: number | null;
  textScore: number;
  categoryScore: number;
  locationScore: number | null;
  dateTimeScore: number | null;
  availableSignals: SignalName[];
  isAiPowered: boolean;
  aiEngineLabel: string;
  matchingReasons: string[];
}

export interface AIMatchProvider {
  readonly name: string;
  readonly isRealAi: boolean;
  compareItems(lost: ItemRecord, found: ItemRecord): Promise<SignalComparisonResult>;
}

const ASSETS_IMAGES_DIR = path.resolve(process.cwd(), 'src', 'assets', 'images');

// Bounded LRU-style embedding cache to reduce repeated Gemini embedding API calls
const MAX_EMBED_CACHE = 500;
const embeddingCache = new Map<string, number[]>();

function getCachedEmbedding(key: string): number[] | undefined {
  const val = embeddingCache.get(key);
  if (val) {
    embeddingCache.delete(key);
    embeddingCache.set(key, val);
  }
  return val;
}

function setCachedEmbedding(key: string, vec: number[]): void {
  if (embeddingCache.size >= MAX_EMBED_CACHE) {
    const oldest = embeddingCache.keys().next().value;
    if (oldest !== undefined) {
      embeddingCache.delete(oldest);
    }
  }
  embeddingCache.set(key, vec);
}

function loadImageInlineData(imageUrl?: string): { mimeType: string; data: string } | null {
  if (!imageUrl || typeof imageUrl !== 'string') return null;
  if (imageUrl.startsWith('data:image/')) {
    const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(imageUrl);
    if (!match) return null;
    return { mimeType: match[1], data: match[2] };
  }
  if (imageUrl.startsWith('/src/assets/images/')) {
    const fileName = imageUrl.replace('/src/assets/images/', '');
    const resolved = path.resolve(ASSETS_IMAGES_DIR, fileName);
    if (!resolved.startsWith(ASSETS_IMAGES_DIR + path.sep)) {
      return null;
    }
    if (!fs.existsSync(resolved)) return null;
    const ext = path.extname(resolved).toLowerCase();
    const mimeType =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : 'image/jpeg';
    const data = fs.readFileSync(resolved).toString('base64');
    return { mimeType, data };
  }
  return null;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function computeCategoryScore(
  lost: Partial<ItemRecord>,
  found: Partial<ItemRecord>
): { score: number; reason?: string } {
  const lostCat = (lost.category || '').trim();
  const foundCat = (found.category || '').trim();
  if (!lostCat || !foundCat) {
    return { score: 0 };
  }
  if (lostCat === foundCat) {
    return { score: 100, reason: `Same category: ${lostCat}` };
  }
  const relatedPairs: Record<string, string[]> = {
    'Wallets and Money': ['Bags', 'Identity Cards', 'Accessories'],
    'Identity Cards': ['Wallets and Money', 'Bags'],
    Electronics: ['Accessories', 'Bags'],
    Accessories: ['Electronics', 'Wallets and Money', 'Clothing'],
    Bags: ['Wallets and Money', 'Books and Stationery', 'Clothing'],
    Keys: ['Accessories'],
  };
  if (relatedPairs[lostCat]?.includes(foundCat)) {
    return { score: 45, reason: `Related categories (${lostCat} / ${foundCat})` };
  }
  return { score: 0 };
}

export function computeLocationScore(
  lost: Partial<ItemRecord>,
  found: Partial<ItemRecord>
): { score: number | null; reason?: string } {
  const lostLoc = (lost.location || '').toLowerCase();
  const foundLoc = (found.location || '').toLowerCase();
  const hasCoords =
    typeof lost.latitude === 'number' &&
    typeof lost.longitude === 'number' &&
    typeof found.latitude === 'number' &&
    typeof found.longitude === 'number' &&
    isValidCoordinates(lost.latitude, lost.longitude) &&
    isValidCoordinates(found.latitude, found.longitude);

  const sharedWords = lostLoc
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3 && foundLoc.includes(w));

  if (!hasCoords) {
    if (!lostLoc || !foundLoc) {
      return { score: null };
    }
    if (lostLoc === foundLoc) {
      return { score: 90, reason: `Matching location name: ${lost.location}` };
    }
    if (sharedWords.length > 0) {
      return { score: Math.min(80, 45 + sharedWords.length * 15), reason: 'Similar location description' };
    }
    return { score: 15 };
  }

  const distKm = haversineKm(lost.latitude!, lost.longitude!, found.latitude!, found.longitude!);
  const meters = Math.round(distKm * 1000);

  let score = 10;
  if (distKm <= 0.15) score = 98;
  else if (distKm <= 0.35) score = 90;
  else if (distKm <= 0.75) score = 78;
  else if (distKm <= 1.5) score = 62;
  else if (distKm <= 3.0) score = 45;
  else if (distKm <= 8.0) score = 25;

  if (sharedWords.length > 0 && score < 88) {
    score = Math.min(96, score + 14);
  }

  let reason: string | undefined;
  if (score >= 80) {
    reason =
      meters < 1000
        ? `Reported within ${meters} meters`
        : `Reported nearby (${distKm.toFixed(1)} km)`;
  } else if (score >= 55) {
    reason = `Moderate proximity (${distKm.toFixed(1)} km apart)`;
  }
  return { score, reason };
}

export function computeDateTimeScore(
  lost: Partial<ItemRecord>,
  found: Partial<ItemRecord>
): { score: number | null; reason?: string } {
  const lostDateStr = (lost.date || '').trim();
  const foundDateStr = (found.date || '').trim();

  if (!isValidIsoDate(lostDateStr) || !isValidIsoDate(foundDateStr)) {
    return { score: null };
  }

  const parseDt = (dateStr: string, timeStr?: string) => {
    const safeTime = timeStr && /^([01]\d|2[0-3]):[0-5]\d/.test(timeStr.trim()) ? timeStr.trim().slice(0, 5) : '12:00';
    return new Date(`${dateStr}T${safeTime}:00Z`);
  };

  const lostDate = parseDt(lostDateStr, lost.time);
  const foundDate = parseDt(foundDateStr, found.time);
  if (Number.isNaN(lostDate.getTime()) || Number.isNaN(foundDate.getTime())) {
    return { score: null };
  }

  const diffHours = (foundDate.getTime() - lostDate.getTime()) / 3600_000;
  const absHours = Math.abs(diffHours);
  const absDays = absHours / 24;

  // If found item was reported more than 24 hours BEFORE lost item, penalize
  if (diffHours < -24) {
    return { score: Math.max(5, Math.round(30 - Math.min(25, absDays * 4))) };
  }

  let score = 15;
  if (absHours <= 4) score = 98;
  else if (absHours <= 24) score = 90;
  else if (absDays <= 2) score = 78;
  else if (absDays <= 5) score = 62;
  else if (absDays <= 10) score = 42;
  else if (absDays <= 21) score = 25;

  let reason: string | undefined;
  if (absHours <= 6) {
    reason = 'Reported within hours of each other';
  } else if (absDays <= 2) {
    reason = 'Reported within 48 hours';
  }
  return { score, reason };
}

const SYNONYMS: Record<string, string[]> = {
  black: ['dark', 'charcoal', 'ebony', 'onyx'],
  wallet: ['billfold', 'bifold', 'purse', 'cardholder'],
  logo: ['emblem', 'mark', 'badge', 'crest', 'symbol', 'decal', 'sticker'],
  laptop: ['macbook', 'notebook', 'computer', 'ultrabook'],
  bag: ['backpack', 'rucksack', 'pack', 'tote', 'satchel'],
  earbuds: ['airpods', 'earphones', 'headphones', 'buds'],
  keys: ['keychain', 'key', 'fob', 'lanyard'],
  blue: ['navy', 'cobalt', 'indigo'],
  red: ['crimson', 'scarlet', 'burgundy'],
  pink: ['magenta', 'rose', 'fuchsia'],
  silver: ['aluminum', 'grey', 'gray', 'metallic'],
  library: ['reading', 'study', 'stacks'],
};

const STOPWORDS = new Set(['the', 'and', 'with', 'near', 'from', 'that', 'this', 'have']);

function expandTokens(text: string): Set<string> {
  const raw = (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));

  const expanded = new Set<string>(raw);
  for (const token of raw) {
    for (const [canonical, alts] of Object.entries(SYNONYMS)) {
      if (token === canonical || alts.includes(token)) {
        expanded.add(canonical);
        alts.forEach((a) => expanded.add(a));
      }
    }
  }
  return expanded;
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export class LocalDemoMatchProvider implements AIMatchProvider {
  readonly name = 'Local Heuristic (Demo Mode)';
  readonly isRealAi = false;

  async compareItems(
    lost: Partial<ItemRecord>,
    found: Partial<ItemRecord>
  ): Promise<SignalComparisonResult> {
    const lostText = `${lost.itemName || ''} ${lost.description || ''} ${lost.color || ''} ${lost.brand || ''}`;
    const foundText = `${found.itemName || ''} ${found.description || ''} ${found.color || ''} ${found.brand || ''}`;

    const lostTokens = expandTokens(lostText);
    const foundTokens = expandTokens(foundText);

    let overlap = 0;
    for (const t of lostTokens) {
      if (foundTokens.has(t)) overlap++;
    }
    const union = new Set([...lostTokens, ...foundTokens]).size || 1;
    const jaccard = lostTokens.size === 0 && foundTokens.size === 0 ? 0 : overlap / union;

    // Color & brand boost
    const lostColor = (lost.color || '').trim().toLowerCase();
    const foundColor = (found.color || '').trim().toLowerCase();
    const lostColorTokens = expandTokens(lostColor);
    const foundColorTokens = expandTokens(foundColor);
    const colorMatch = Boolean(
      lostColor &&
        foundColor &&
        (lostColor.includes(foundColor) ||
          foundColor.includes(lostColor) ||
          [...lostColorTokens].some((c) => foundColorTokens.has(c)))
    );

    const lostBrand = (lost.brand || '').trim().toLowerCase();
    const foundBrand = (found.brand || '').trim().toLowerCase();
    const brandMatch = Boolean(
      lostBrand &&
        foundBrand &&
        lostBrand !== 'unknown' &&
        foundBrand !== 'unknown' &&
        (lostBrand.includes(foundBrand) || foundBrand.includes(lostBrand))
    );

    let textScore = Math.round(
      Math.min(100, jaccard * 145 + (colorMatch ? 18 : 0) + (brandMatch ? 15 : 0))
    );
    if (textScore < 10 && overlap > 0) textScore = 22;

    const cat = computeCategoryScore(lost, found);
    const loc = computeLocationScore(lost, found);
    const dt = computeDateTimeScore(lost, found);

    const availableSignals: SignalName[] = ['text', 'category'];
    if (loc.score !== null) availableSignals.push('location');
    if (dt.score !== null) availableSignals.push('datetime');

    const reasons: string[] = [];
    if (cat.reason) reasons.push(cat.reason);
    if (colorMatch && lost.color) reasons.push(`Matching color profile (${lost.color})`);
    if (brandMatch && lost.brand) reasons.push(`Matching brand (${lost.brand})`);
    if (textScore >= 60) reasons.push('High keyword and description overlap');
    if (loc.reason) reasons.push(loc.reason);
    if (dt.reason) reasons.push(dt.reason);

    // Explicitly do NOT fabricate an imageScore in demo mode without vision AI
    return {
      imageScore: null,
      textScore,
      categoryScore: cat.score,
      locationScore: loc.score,
      dateTimeScore: dt.score,
      availableSignals,
      isAiPowered: false,
      aiEngineLabel: this.name,
      matchingReasons:
        reasons.length > 0 ? reasons : ['Partial attribute similarity (Demo Mode heuristic)'],
    };
  }
}

class GeminiAIMatchProvider implements AIMatchProvider {
  readonly name = 'Gemini AI (Vision + Embeddings)';
  readonly isRealAi = true;
  private ai: GoogleGenAI;

  constructor(apiKey: string) {
    this.ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  async extractVisualSummary(imageUrl: string): Promise<string | undefined> {
    const img = loadImageInlineData(imageUrl);
    if (!img) return undefined;
    try {
      const response = await this.ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: img },
            {
              text: 'Describe this lost/found object concisely in 1-2 sentences: object type, shape, primary colors, visible brand or logo, and any distinctive marks.',
            },
          ],
        },
      });
      return response.text?.trim();
    } catch (err) {
      console.warn('Gemini image summary extraction failed:', err);
      return undefined;
    }
  }

  private async getEmbeddings(textA: string, textB: string): Promise<[number[], number[]]> {
    const keyA = crypto.createHash('sha256').update(textA).digest('hex');
    const keyB = crypto.createHash('sha256').update(textB).digest('hex');
    const cachedA = getCachedEmbedding(keyA);
    const cachedB = getCachedEmbedding(keyB);
    if (cachedA && cachedB) {
      return [cachedA, cachedB];
    }

    const toFetch: string[] = [];
    if (!cachedA) toFetch.push(textA);
    if (!cachedB && keyB !== keyA) toFetch.push(textB);

    const embedResult = await this.ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: toFetch,
    });

    let idx = 0;
    let vecA = cachedA;
    if (!vecA) {
      vecA = embedResult.embeddings?.[idx++]?.values;
      if (vecA) setCachedEmbedding(keyA, vecA);
    }
    let vecB = cachedB;
    if (!vecB) {
      vecB = keyB === keyA ? vecA : embedResult.embeddings?.[idx]?.values;
      if (vecB) setCachedEmbedding(keyB, vecB);
    }

    if (!vecA || !vecB) {
      throw new Error('Embedding vectors missing from Gemini API response');
    }
    return [vecA, vecB];
  }

  async compareItems(lost: ItemRecord, found: ItemRecord): Promise<SignalComparisonResult> {
    const cat = computeCategoryScore(lost, found);
    const loc = computeLocationScore(lost, found);
    const dt = computeDateTimeScore(lost, found);

    const availableSignals: SignalName[] = ['text', 'category'];
    if (loc.score !== null) availableSignals.push('location');
    if (dt.score !== null) availableSignals.push('datetime');

    const reasons: string[] = [];
    if (cat.reason) reasons.push(cat.reason);
    if (loc.reason) reasons.push(loc.reason);
    if (dt.reason) reasons.push(dt.reason);

    // 1. Text similarity using Gemini Embeddings (gemini-embedding-2)
    const lostText = `${lost.itemName || ''}. Category: ${lost.category || ''}. Color: ${lost.color || ''}. Brand: ${lost.brand || 'unspecified'}. Description: ${lost.description || ''}`;
    const foundText = `${found.itemName || ''}. Category: ${found.category || ''}. Color: ${found.color || ''}. Brand: ${found.brand || 'unspecified'}. Description: ${found.description || ''}`;

    const [vecA, vecB] = await this.getEmbeddings(lostText, foundText);

    const rawCosine = cosineSimilarity(vecA, vecB);
    // Typical embedding cosine similarity for related vs unrelated text sits between ~0.35 and ~0.90
    const normalizedTextScore = Math.round(
      Math.max(0, Math.min(100, ((rawCosine - 0.35) / 0.55) * 100))
    );

    if (normalizedTextScore >= 75) {
      reasons.push('Strong semantic description similarity (Gemini Embeddings)');
    } else if (normalizedTextScore >= 50) {
      reasons.push('Moderate semantic description overlap (Gemini Embeddings)');
    }

    // 2. Multimodal Image Comparison (only when BOTH items have valid images)
    let imageScore: number | null = null;
    const lostImg = loadImageInlineData(lost.imageUrl);
    const foundImg = loadImageInlineData(found.imageUrl);

    if (lostImg && foundImg) {
      try {
        const visionResp = await this.ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              {
                text: `Compare Image 1 (Lost item: "${lost.itemName}") and Image 2 (Found item: "${found.itemName}"). Evaluate whether these photographs show the same physical object or closely matching models based on object type, shape, color, brand/logo, and distinctive visual details.`,
              },
              { inlineData: lostImg },
              { inlineData: foundImg },
            ],
          },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                visualSimilarityScore: {
                  type: Type.INTEGER,
                  description: 'Visual similarity score from 0 to 100.',
                },
                visualReason: {
                  type: Type.STRING,
                  description: 'Short 1-sentence explanation of visual comparison.',
                },
              },
              required: ['visualSimilarityScore', 'visualReason'],
            },
          },
        });
        const parsed = JSON.parse(visionResp.text || '{}') as {
          visualSimilarityScore?: number;
          visualReason?: string;
        };
        if (typeof parsed.visualSimilarityScore === 'number') {
          imageScore = Math.max(0, Math.min(100, Math.round(parsed.visualSimilarityScore)));
          availableSignals.unshift('image');
          if (parsed.visualReason) {
            reasons.unshift(parsed.visualReason);
          }
        }
      } catch (err) {
        console.warn('Gemini vision comparison skipped for pair:', err);
      }
    }

    return {
      imageScore,
      textScore: normalizedTextScore,
      categoryScore: cat.score,
      locationScore: loc.score,
      dateTimeScore: dt.score,
      availableSignals,
      isAiPowered: true,
      aiEngineLabel: this.name,
      matchingReasons: reasons,
    };
  }
}

export function computeWeightedOverallScore(
  signals: SignalComparisonResult,
  weights: MatchingWeights
): number {
  let weightedSum = 0;
  let totalAvailableWeight = 0;

  if (signals.availableSignals.includes('image') && signals.imageScore !== null) {
    weightedSum += signals.imageScore * weights.image;
    totalAvailableWeight += weights.image;
  }
  if (signals.availableSignals.includes('text') && signals.textScore !== null) {
    weightedSum += signals.textScore * weights.text;
    totalAvailableWeight += weights.text;
  }
  if (signals.availableSignals.includes('category') && signals.categoryScore !== null) {
    weightedSum += signals.categoryScore * weights.category;
    totalAvailableWeight += weights.category;
  }
  if (signals.availableSignals.includes('location') && signals.locationScore !== null) {
    weightedSum += signals.locationScore * weights.location;
    totalAvailableWeight += weights.location;
  }
  if (signals.availableSignals.includes('datetime') && signals.dateTimeScore !== null) {
    weightedSum += signals.dateTimeScore * weights.datetime;
    totalAvailableWeight += weights.datetime;
  }

  if (totalAvailableWeight <= 0) return 0;
  return Math.round(weightedSum / totalAvailableWeight);
}

export function getActiveAIProvider(): AIMatchProvider {
  const apiKey = getGeminiApiKey();
  if (apiKey) {
    return new GeminiAIMatchProvider(apiKey);
  }
  return new LocalDemoMatchProvider();
}

export async function analyzeUploadedItemImage(imageUrl?: string): Promise<string | undefined> {
  const apiKey = getGeminiApiKey();
  if (!apiKey || !imageUrl) return undefined;
  const provider = new GeminiAIMatchProvider(apiKey);
  return provider.extractVisualSummary(imageUrl);
}

export async function runMatchingForItem(
  targetItem: ItemRecord,
  preloadedItems?: ItemRecord[]
): Promise<MatchRecord[]> {
  if (targetItem.status === 'Rejected' || targetItem.status === 'Returned') {
    return [];
  }

  const allItems = preloadedItems || (await store.listItems());
  const oppositeType = targetItem.reportType === 'lost' ? 'found' : 'lost';
  const candidates = allItems.filter(
    (item) =>
      item.reportType === oppositeType &&
      item.id !== targetItem.id &&
      item.status !== 'Rejected' &&
      item.status !== 'Returned'
  );

  const provider = getActiveAIProvider();
  const fallbackProvider = new LocalDemoMatchProvider();
  const weights = getMatchingWeights();
  const createdOrUpdatedMatches: MatchRecord[] = [];

  for (const candidate of candidates) {
    const lost = targetItem.reportType === 'lost' ? targetItem : candidate;
    const found = targetItem.reportType === 'found' ? targetItem : candidate;

    // Quick pre-filter: skip wildly unrelated categories if text also has zero overlap
    const cat = computeCategoryScore(lost, found);
    if (cat.score === 0) {
      const lostTok = expandTokens(`${lost.itemName || ''} ${lost.description || ''}`);
      const foundTok = expandTokens(`${found.itemName || ''} ${found.description || ''}`);
      let shared = 0;
      for (const t of lostTok) if (foundTok.has(t)) shared++;
      if (shared === 0) continue;
    }

    let comparison: SignalComparisonResult;
    try {
      comparison = await provider.compareItems(lost, found);
    } catch (err) {
      console.warn('Primary AI match provider failed, using explicit demo fallback:', err);
      comparison = await fallbackProvider.compareItems(lost, found);
    }

    const overallScore = computeWeightedOverallScore(comparison, weights);
    if (overallScore < 50) {
      continue;
    }

    const match = await store.upsertMatch({
      lostItemId: lost.id,
      foundItemId: found.id,
      overallScore,
      imageScore: comparison.imageScore,
      textScore: comparison.textScore,
      categoryScore: comparison.categoryScore,
      locationScore: comparison.locationScore,
      dateTimeScore: comparison.dateTimeScore,
      availableSignals: comparison.availableSignals,
      isAiPowered: comparison.isAiPowered,
      aiEngineLabel: comparison.aiEngineLabel,
      matchingReasons: comparison.matchingReasons,
      status: 'Pending',
      reportedIncorrectBy: [],
    });

    createdOrUpdatedMatches.push(match);

    if (overallScore >= 70 && match.status !== 'Dismissed' && match.status !== 'Returned') {
      if (lost.status === 'New' || lost.status === 'Waiting') {
        await store.updateItem(lost.id, { status: 'Matched' });
      }
      if (found.status === 'New' || found.status === 'Waiting') {
        await store.updateItem(found.id, { status: 'Matched' });
      }

      if (lost.userId !== found.userId) {
        const lostAlreadyNotified = await store.hasMatchNotification(lost.userId, match.id);
        if (!lostAlreadyNotified) {
          await emitNotification({
            userId: lost.userId,
            title: 'Possible Match Found!',
            message: `We found a similar ${found.itemName} near ${found.location} (${overallScore}% match). Check the AI Match Center to view details.`,
            type: 'match',
            relatedItemId: lost.id,
            relatedMatchId: match.id,
          });
        }
        const foundAlreadyNotified = await store.hasMatchNotification(found.userId, match.id);
        if (!foundAlreadyNotified) {
          await emitNotification({
            userId: found.userId,
            title: 'Lost Report Matched!',
            message: `Your found item "${found.itemName}" matched a lost report (${overallScore}% confidence).`,
            type: 'match',
            relatedItemId: found.id,
            relatedMatchId: match.id,
          });
        }
      }
    }
  }

  return createdOrUpdatedMatches;
}

export async function runFullMatchSweep(): Promise<MatchRecord[]> {
  const items = await store.listItems();
  const lostItems = items.filter(
    (i) => i.reportType === 'lost' && i.status !== 'Rejected' && i.status !== 'Returned'
  );
  const results: MatchRecord[] = [];
  for (const lost of lostItems) {
    const matches = await runMatchingForItem(lost, items);
    results.push(...matches);
  }
  return results;
}
