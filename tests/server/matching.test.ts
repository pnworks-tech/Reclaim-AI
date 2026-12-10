// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import {
  LocalDemoMatchProvider,
  computeCategoryScore,
  computeDateTimeScore,
  computeLocationScore,
  computeWeightedOverallScore,
  runFullMatchSweep,
  runMatchingForItem,
} from '../../server/ai/matchingService.ts';
import { configureTestStore, store } from '../../server/db/store.ts';
import { hashPassword } from '../../server/auth/security.ts';
import type { ItemRecord, MatchingWeights } from '../../src/types/reclaim.ts';

function makeItem(overrides: Partial<ItemRecord>): ItemRecord {
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: overrides.id || 'item-1',
    reportId: overrides.reportId || 'REC-L-001',
    userId: overrides.userId || 'user-1',
    reporterName: overrides.reporterName || 'Alex Chen',
    reportType: overrides.reportType || 'lost',
    itemName: overrides.itemName || 'Black Leather Wallet',
    category: overrides.category || 'Wallets and Money',
    description:
      overrides.description ||
      'Black leather bifold wallet with a red shield emblem on the front corner.',
    color: overrides.color || 'Black',
    brand: overrides.brand,
    imageUrl: overrides.imageUrl,
    date: overrides.date !== undefined ? overrides.date : today,
    time: overrides.time !== undefined ? overrides.time : '14:00',
    location: overrides.location !== undefined ? overrides.location : 'Main Campus Library',
    latitude: overrides.latitude !== undefined ? overrides.latitude : 37.8722,
    longitude: overrides.longitude !== undefined ? overrides.longitude : -122.2595,
    contactInfo: overrides.contactInfo || 'alex@campus.edu',
    status: overrides.status || 'New',
    createdAt: overrides.createdAt || new Date().toISOString(),
  };
}

const DEFAULT_WEIGHTS: MatchingWeights = {
  image: 35,
  text: 25,
  category: 15,
  location: 15,
  datetime: 10,
};

describe('AI Matching Engine & Weighted Scoring', () => {
  const provider = new LocalDemoMatchProvider();

  beforeEach(() => {
    configureTestStore({ dbPath: ':memory:', seed: false });
  });

  it('1. Scores highly similar descriptions & synonyms high on text and overall score', async () => {
    const lost = makeItem({
      reportType: 'lost',
      itemName: 'Black Leather Bifold Wallet',
      description: 'Dark black leather wallet with a red shield logo near the corner.',
      color: 'Black',
      brand: 'Herschel',
    });
    const found = makeItem({
      id: 'item-2',
      userId: 'user-2',
      reportType: 'found',
      itemName: 'Dark Billfold with Red Emblem',
      description: 'Found a dark leather wallet with a red emblem near the study tables.',
      color: 'Dark',
      brand: 'Herschel',
      latitude: 37.8723,
      longitude: -122.2594,
    });

    const signals = await provider.compareItems(lost, found);
    const overall = computeWeightedOverallScore(signals, DEFAULT_WEIGHTS);

    expect(signals.textScore).toBeGreaterThanOrEqual(60);
    expect(signals.categoryScore).toBe(100);
    expect(signals.locationScore).toBeGreaterThanOrEqual(90);
    expect(overall).toBeGreaterThanOrEqual(75);
  });

  it('2. Scores completely different descriptions very low on text similarity', async () => {
    const lost = makeItem({
      reportType: 'lost',
      itemName: 'Blue Ceramic Coffee Mug',
      category: 'Other',
      description: 'Handcrafted ceramic coffee mug with floral glaze.',
      color: 'Blue',
      brand: 'Artisan',
    });
    const found = makeItem({
      id: 'item-2',
      userId: 'user-2',
      reportType: 'found',
      itemName: 'Red Skateboard Helmet',
      category: 'Accessories',
      description: 'Protective matte crimson bicycle helmet with chin strap.',
      color: 'Red',
      brand: 'Giro',
    });

    const signals = await provider.compareItems(lost, found);
    expect(signals.textScore).toBeLessThan(15);
    expect(signals.categoryScore).toBe(0);
  });

  it('3. Computes exact category scores for matching, related, and different categories', () => {
    const same = computeCategoryScore(
      { category: 'Electronics' },
      { category: 'Electronics' }
    );
    const related = computeCategoryScore(
      { category: 'Wallets and Money' },
      { category: 'Identity Cards' }
    );
    const different = computeCategoryScore(
      { category: 'Electronics' },
      { category: 'Keys' }
    );

    expect(same.score).toBe(100);
    expect(related.score).toBe(45);
    expect(different.score).toBe(0);
  });

  it('4. Scores nearby locations high (>=90) and distant locations low (<=25)', () => {
    const nearby = computeLocationScore(
      { location: 'Library 2nd Floor', latitude: 37.8722, longitude: -122.2595 },
      { location: 'Library Study Area', latitude: 37.8725, longitude: -122.2593 }
    );
    const distant = computeLocationScore(
      { location: 'North Gate', latitude: 37.8758, longitude: -122.2598 },
      { location: 'Downtown Terminal', latitude: 37.7897, longitude: -122.4014 }
    );

    expect(nearby.score).not.toBeNull();
    expect(nearby.score!).toBeGreaterThanOrEqual(90);
    expect(distant.score).not.toBeNull();
    expect(distant.score!).toBeLessThanOrEqual(25);
  });

  it('5. Handles missing images without fabricating an imageScore and normalizes weights', async () => {
    const lost = makeItem({ imageUrl: undefined });
    const found = makeItem({ id: 'item-2', reportType: 'found', imageUrl: undefined });

    const signals = await provider.compareItems(lost, found);
    expect(signals.imageScore).toBeNull();
    expect(signals.availableSignals).not.toContain('image');

    const overall = computeWeightedOverallScore(signals, DEFAULT_WEIGHTS);
    // Weight sum without image is 25+15+15+10 = 65; ensure normalized within 0-100
    expect(overall).toBeGreaterThan(80);
    expect(overall).toBeLessThanOrEqual(100);
  });

  it('6. Handles missing optional fields (brand, color, location) without crashing', async () => {
    const lost = makeItem({
      brand: undefined,
      color: '',
      location: '',
      latitude: Number.NaN,
      longitude: Number.NaN,
    });
    const found = makeItem({
      id: 'item-2',
      reportType: 'found',
      brand: undefined,
      color: '',
      location: '',
      latitude: Number.NaN,
      longitude: Number.NaN,
    });

    const signals = await provider.compareItems(lost, found);
    expect(signals.locationScore).toBeNull();
    expect(signals.availableSignals).not.toContain('location');
    const overall = computeWeightedOverallScore(signals, DEFAULT_WEIGHTS);
    expect(Number.isFinite(overall)).toBe(true);
    expect(overall).toBeGreaterThanOrEqual(0);
  });

  it('7. Handles missing or invalid dates safely without throwing or producing NaN', async () => {
    expect(computeDateTimeScore({ date: '' }, { date: '2026-05-01' }).score).toBeNull();
    expect(computeDateTimeScore({ date: 'not-a-date' }, { date: '2026-05-01' }).score).toBeNull();
    expect(computeDateTimeScore({ date: '2026-02-30' }, { date: '2026-05-01' }).score).toBeNull();

    const lost = makeItem({ date: 'invalid-date', time: '' });
    const found = makeItem({ id: 'item-2', reportType: 'found', date: '', time: '99:99' });

    const signals = await provider.compareItems(lost, found);
    expect(signals.dateTimeScore).toBeNull();
    expect(signals.availableSignals).not.toContain('datetime');

    const overall = computeWeightedOverallScore(signals, DEFAULT_WEIGHTS);
    expect(Number.isNaN(overall)).toBe(false);
    expect(overall).toBeGreaterThan(0);
  });

  it('8. Computes exact weighted match percentage across full and partial signals', () => {
    const fullSignals = {
      imageScore: 80,
      textScore: 60,
      categoryScore: 100,
      locationScore: 90,
      dateTimeScore: 50,
      availableSignals: ['image', 'text', 'category', 'location', 'datetime'] as const,
      isAiPowered: false,
      aiEngineLabel: 'Test',
      matchingReasons: [],
    };
    // (80*35 + 60*25 + 100*15 + 90*15 + 50*10) / 100 = (2800 + 1500 + 1500 + 1350 + 500) / 100 = 76.5 -> 77
    expect(computeWeightedOverallScore({ ...fullSignals, availableSignals: [...fullSignals.availableSignals] }, DEFAULT_WEIGHTS)).toBe(77);

    // Without image: (60*25 + 100*15 + 90*15 + 50*10) / 65 = (1500 + 1500 + 1350 + 500) / 65 = 4850 / 65 = 74.61 -> 75
    expect(
      computeWeightedOverallScore(
        {
          ...fullSignals,
          imageScore: null,
          availableSignals: ['text', 'category', 'location', 'datetime'],
        },
        DEFAULT_WEIGHTS
      )
    ).toBe(75);
  });

  it('9. Persists matches, updates item statuses, creates notifications, and preserves Dismissed matches on sweep', async () => {
    const owner = await store.createUser({
      name: 'Owner One',
      email: 'owner@campus.edu',
      passwordHash: hashPassword('Secret123!'),
      role: 'user',
    });
    const finder = await store.createUser({
      name: 'Finder Two',
      email: 'finder@campus.edu',
      passwordHash: hashPassword('Secret123!'),
      role: 'user',
    });

    const today = new Date().toISOString().slice(0, 10);
    const lost = await store.createItem({
      reportId: 'REC-L-100',
      userId: owner.id,
      reporterName: owner.name,
      reportType: 'lost',
      itemName: 'Silver MacBook Pro 14',
      category: 'Electronics',
      description: 'Silver Apple MacBook Pro 14-inch laptop with purple sticker on lid.',
      color: 'Silver',
      brand: 'Apple',
      date: today,
      time: '10:00',
      location: 'Engineering Lecture Hall',
      latitude: 37.8744,
      longitude: -122.2582,
      contactInfo: 'owner@campus.edu',
      status: 'New',
    });

    const found = await store.createItem({
      reportId: 'REC-F-200',
      userId: finder.id,
      reporterName: finder.name,
      reportType: 'found',
      itemName: 'Silver Apple Laptop with Sticker',
      category: 'Electronics',
      description: 'Found silver Apple MacBook laptop with a purple sticker on the lid.',
      color: 'Silver',
      brand: 'Apple',
      date: today,
      time: '11:30',
      location: 'Engineering Lecture Hall 204',
      latitude: 37.8745,
      longitude: -122.2581,
      contactInfo: 'finder@campus.edu',
      status: 'New',
    });

    const created = await runMatchingForItem(found);
    expect(created).toHaveLength(1);
    expect(created[0].overallScore).toBeGreaterThanOrEqual(70);

    const updatedLost = await store.findItemById(lost.id);
    const updatedFound = await store.findItemById(found.id);
    expect(updatedLost?.status).toBe('Matched');
    expect(updatedFound?.status).toBe('Matched');

    const ownerNotifs = await store.listNotificationsForUser(owner.id);
    const finderNotifs = await store.listNotificationsForUser(finder.id);
    expect(ownerNotifs).toHaveLength(1);
    expect(ownerNotifs[0].type).toBe('match');
    expect(finderNotifs).toHaveLength(1);

    // Dismiss the match and re-run full sweep: should NOT duplicate notifications or un-dismiss match
    await store.updateMatch(created[0].id, { status: 'Dismissed', reportedIncorrectBy: [owner.id] });
    await runFullMatchSweep();

    const reloadedMatch = await store.findMatchById(created[0].id);
    expect(reloadedMatch?.status).toBe('Dismissed');
    expect(reloadedMatch?.reportedIncorrectBy).toEqual([owner.id]);
    expect((await store.listNotificationsForUser(owner.id))).toHaveLength(1);
  });
});
