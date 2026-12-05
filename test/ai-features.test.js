import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { extractAnthropicText, resolveAnthropicConfig } from '../src/anthropic-client.js';
import { matchDetectedCards, normalizeCardText } from '../src/card-matcher.js';
import { getCachedCatalog, retrieveChatContext } from '../src/chat-retrieval.js';
import { database } from '../src/db.js';
import { buildHomeFeed } from '../src/home-feed.js';
import { POST as chatPost } from '../app/api/chat/route.js';
import { POST as detectCardsPost } from '../app/api/onboarding/detect-cards/route.js';
import { GET as profileCardsGet, POST as profileCardsPost } from '../app/api/profile/cards/route.js';

delete process.env.DATABASE_URL;
process.env.DEMO_DATA = '1';
process.env.DINING_DATA_DIR = 'memory://';
after(async () => (await database()).close());

test('extractAnthropicText extracts text after thinking blocks and resolveAnthropicConfig resolves defaults/overrides', () => {
  const payload = {
    content: [
      { type: 'thinking', thinking: 'Reasoning about Karachi dining deals...' },
      { type: 'text', text: 'Line one.' },
      { type: 'text', text: 'Line two.' },
    ],
  };
  assert.equal(extractAnthropicText(payload), 'Line one.\nLine two.');
  assert.equal(extractAnthropicText({ content: [{ type: 'thinking', thinking: 'Only thinking' }] }), '');

  const override = resolveAnthropicConfig({
    apiKey: '  byok-key  ',
    baseUrl: 'https://example.test/anthropic/',
    model: 'custom-model',
  });
  assert.deepEqual(override, {
    apiKey: 'byok-key',
    baseUrl: 'https://example.test/anthropic',
    model: 'custom-model',
  });
});

test('buildHomeFeed prioritizes saved-card matches, supports nearest/discount sorts, and excludes expired offers', () => {
  const mockCatalog = {
    cards: [
      { id: 'askari-world-credit', bank: 'Askari Bank', name: 'Mastercard World Credit' },
      { id: 'meezan-visa-infinite', bank: 'Meezan Bank', name: 'Visa Infinite Debit' },
    ],
    places: [
      {
        id: 'far-saved',
        name: 'Far Saved Spot',
        category: 'restaurant',
        area: 'DHA Phase 6',
        lat: 24.79,
        lon: 67.06,
        rating: 4.4,
        offers: [
          {
            id: 'o-saved',
            issuer: 'Askari Bank',
            rate: 40,
            cap: 5000,
            startsOn: '2026-01-01',
            endsOn: '2027-01-01',
            cardIds: ['askari-world-credit'],
            branchConfirmed: true,
          },
        ],
      },
      {
        id: 'near-other',
        name: 'Near Other Spot',
        category: 'cafe',
        area: 'Tipu Sultan',
        lat: 24.866,
        lon: 67.063,
        rating: 4.8,
        offers: [
          {
            id: 'o-other',
            issuer: 'Meezan Bank',
            rate: 50,
            cap: 2000,
            startsOn: '2026-01-01',
            endsOn: '2027-01-01',
            cardIds: ['meezan-visa-infinite'],
          },
        ],
      },
      {
        id: 'expired-place',
        name: 'Expired Place',
        category: 'restaurant',
        area: 'Clifton',
        lat: 24.865,
        lon: 67.062,
        rating: 5.0,
        offers: [
          {
            id: 'o-expired',
            issuer: 'Askari Bank',
            rate: 60,
            startsOn: '2025-01-01',
            endsOn: '2025-12-31',
            cardIds: ['askari-world-credit'],
          },
        ],
      },
    ],
  };

  const recommended = buildHomeFeed(mockCatalog, {
    savedCardIds: ['askari-world-credit'],
    date: '2026-12-05',
    sort: 'recommended',
  });
  assert.equal(recommended.total, 2);
  assert.equal(recommended.items[0].place.id, 'far-saved');
  assert.equal(recommended.items[0].matchesUserCard, true);
  assert.equal(recommended.stats.matchedPlacesCount, 1);
  assert.equal(recommended.stats.totalPlacesWithOffers, 2);
  assert.equal(recommended.stats.topDiscount, 50);
  assert.ok(!recommended.items[0].reason.includes('!'));
  assert.ok(!recommended.items[0].reason.includes('-'));

  const nearest = buildHomeFeed(mockCatalog, {
    savedCardIds: ['askari-world-credit'],
    date: '2026-12-05',
    sort: 'nearest',
  });
  assert.equal(nearest.items[0].place.id, 'near-other');

  const discount = buildHomeFeed(mockCatalog, {
    savedCardIds: ['askari-world-credit'],
    date: '2026-12-05',
    sort: 'discount',
  });
  assert.equal(discount.items[0].place.id, 'near-other');

  const onlySaved = buildHomeFeed(mockCatalog, {
    savedCardIds: ['askari-world-credit'],
    date: '2026-12-05',
    onlySavedCards: true,
  });
  assert.equal(onlySaved.total, 1);
  assert.equal(onlySaved.items[0].place.id, 'far-saved');
});

test('matchDetectedCards matches Pakistani bank cards with aliases and deduplicates by cardId', () => {
  const catalog = getCachedCatalog();
  assert.equal(normalizeCardText('UBL - Visa Infinite!'), 'ubl visa infinite');

  const detections = [
    { rawLabel: 'Meezan Bank Visa Infinite Debit', bank: 'Meezan', productName: 'Visa Infinite Debit', network: 'Visa', tier: 'Infinite', cardType: 'Debit', confidence: 0.94 },
    { rawLabel: 'Meezan Visa Infinite', bank: 'Meezan Bank', productName: 'Visa Infinite', confidence: 0.72 },
    { rawLabel: 'Habib Metropolitan Bank Visa Platinum Debit', bank: 'HabibMetro', productName: 'Visa Platinum Debit', confidence: 0.9 },
    { rawLabel: 'Askari Bank Mastercard World Credit', bank: 'Askari', productName: 'Mastercard World Credit', confidence: 0.88 },
    { rawLabel: 'United Bank Limited Visa Infinite', bank: 'United Bank', productName: 'Visa Infinite', confidence: 0.91 },
    { rawLabel: 'Bank Islami Mastercard Titanium Debit', bank: 'Bank Islami', productName: 'Mastercard Titanium Debit', confidence: 0.85 },
    { rawLabel: 'Unknown Foreign Amex Centurion', bank: 'Amex Global', productName: 'Centurion', confidence: 0.6 },
  ];

  const { matched, unmatched } = matchDetectedCards(detections, catalog.cards);
  const matchedIds = matched.map((m) => m.cardId);

  assert.equal(matchedIds.filter((id) => id === 'meezan-visa-infinite').length, 1);
  assert.equal(matched.find((m) => m.cardId === 'meezan-visa-infinite')?.confidence, 0.94);
  assert.ok(matchedIds.includes('habibmetro-platinum'));
  assert.ok(matchedIds.includes('askari-world-credit'));
  assert.ok(matchedIds.includes('ubl-infinite'));
  assert.ok(matchedIds.includes('bankislami-titanium'));
  assert.equal(unmatched.length, 1);
  assert.equal(unmatched[0].bank, 'Amex Global');
});

test('retrieveChatContext grounds area, cuisine, and saved cards from real Karachi catalog', () => {
  const catalog = getCachedCatalog();
  const result = retrieveChatContext(catalog, {
    query: 'Best BBQ or Pakistani deals in Clifton with my Askari card at least 20% off',
    savedCardIds: ['askari-world-credit'],
    date: '2026-12-05',
    limit: 6,
  });

  assert.ok(result.recommendations.length > 0);
  assert.ok(result.recommendations.length <= 6);
  assert.ok(result.appliedHints.areas.includes('clifton'));
  assert.ok(result.appliedHints.cuisines.includes('bbq & pakistani'));
  assert.equal(result.appliedHints.minDiscount, 20);
  assert.ok(result.appliedHints.banks.includes('Askari Bank'));
  assert.ok(result.contextText.includes('Verified Karachi dining matches'));

  const first = result.recommendations[0];
  assert.equal(typeof first.name, 'string');
  assert.equal(typeof first.distance, 'number');
  assert.ok(first.bestDiscount !== null);
});

test('POST /api/chat returns graceful grounded fallback without API key in both JSON and SSE modes', async () => {
  const prevKey = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;

  try {
    const jsonRes = await chatPost(
      new Request('http://example.test/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: 'Best coffee or pizza deals in Clifton?' }],
          savedCardIds: ['meezan-visa-infinite'],
          date: '2026-12-05',
          stream: false,
        }),
      }),
    );
    assert.equal(jsonRes.status, 200);
    const jsonBody = await jsonRes.json();
    assert.equal(jsonBody.fallback, true);
    assert.ok(jsonBody.reply.length > 10);
    assert.ok(Array.isArray(jsonBody.recommendations) && jsonBody.recommendations.length > 0);

    const sseRes = await chatPost(
      new Request('http://example.test/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: 'Deals near me in DHA' }],
          date: '2026-12-05',
          stream: true,
        }),
      }),
    );
    assert.equal(sseRes.status, 200);
    assert.ok(sseRes.headers.get('content-type')?.includes('text/event-stream'));
    const sseText = await sseRes.text();
    assert.ok(sseText.includes('event: meta'));
    assert.ok(sseText.includes('event: delta'));
    assert.ok(sseText.includes('event: done'));

    const invalidRes = await chatPost(
      new Request('http://example.test/api/chat', {
        method: 'POST',
        body: JSON.stringify({ messages: [] }),
      }),
    );
    assert.equal(invalidRes.status, 400);
  } finally {
    if (prevKey !== undefined) process.env.ANTHROPIC_API_KEY = prevKey;
  }
});

test('POST /api/onboarding/detect-cards validates mediaType, payload size, and missing API key', async () => {
  const prevKey = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;

  try {
    const badMedia = await detectCardsPost(
      new Request('http://example.test/api/onboarding/detect-cards', {
        method: 'POST',
        body: JSON.stringify({
          imageBase64: 'A'.repeat(64),
          mediaType: 'image/svg+xml',
        }),
      }),
    );
    assert.equal(badMedia.status, 400);

    const oversized = await detectCardsPost(
      new Request('http://example.test/api/onboarding/detect-cards', {
        method: 'POST',
        body: JSON.stringify({
          imageBase64: 'A'.repeat(7_500_001),
          mediaType: 'image/jpeg',
        }),
      }),
    );
    assert.equal(oversized.status, 413);

    const noKey = await detectCardsPost(
      new Request('http://example.test/api/onboarding/detect-cards', {
        method: 'POST',
        body: JSON.stringify({
          imageBase64: 'A'.repeat(64),
          mediaType: 'image/jpeg',
        }),
      }),
    );
    assert.equal(noKey.status, 400);
    const noKeyJson = await noKey.json();
    assert.equal(typeof noKeyJson.error, 'string');
  } finally {
    if (prevKey !== undefined) process.env.ANTHROPIC_API_KEY = prevKey;
  }
});

test('GET and POST /api/profile/cards validate cardIds cleanly for guests', async () => {
  const getRes = await profileCardsGet();
  assert.equal(getRes.status, 200);
  assert.deepEqual(await getRes.json(), { authenticated: false, cardIds: [] });

  const postRes = await profileCardsPost(
    new Request('http://example.test/api/profile/cards', {
      method: 'POST',
      body: JSON.stringify({
        cardIds: ['meezan-visa-infinite', 'askari-world-credit', 'nonexistent-card-id'],
      }),
    }),
  );
  assert.equal(postRes.status, 200);
  const body = await postRes.json();
  assert.deepEqual(body, {
    ok: true,
    cardIds: ['meezan-visa-infinite', 'askari-world-credit'],
    savedToAccount: false,
  });

  const badRes = await profileCardsPost(
    new Request('http://example.test/api/profile/cards', {
      method: 'POST',
      body: JSON.stringify({ cardIds: 'invalid' }),
    }),
  );
  assert.equal(badRes.status, 400);
});
