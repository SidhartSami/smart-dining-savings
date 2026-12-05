import assert from 'node:assert/strict';
import { test } from 'node:test';
import { combineFilters, mentionedCards, parseQuestion } from '../src/dining-request.js';

const restaurants = [
  { city: 'Lahore', area: 'Gulberg', cuisine: 'Italian' },
  { city: 'Karachi', area: 'Clifton', cuisine: 'Seafood' },
];
const cards = [{ id: 'summit', bank: 'Summit Bank', name: 'Signature Debit' }];
const catalog = { restaurants, cards };

test('extracts the party size and budget, and only recognizes published catalog options', () => {
  const question = 'Italian dinner in Gulberg tomorrow with three friends under Rs. 8k using Summit Bank Signature';
  assert.deepEqual(parseQuestion(question, catalog, '2026-12-05'), {
    city: null, area: 'Gulberg', cuisine: 'Italian', date: '2026-12-06', partySize: 4,
    budget: 800_000, subtotal: null,
  });
  assert.deepEqual(mentionedCards(question, cards), ['summit']);
  assert.deepEqual(mentionedCards('Summit Bank Platinum', cards), []);
});

test('applies a follow-up budget while retaining catalog filters', () => {
  const initial = parseQuestion('Italian food in Lahore under Rs. 4,500', catalog, '2026-12-05');
  const followUp = parseQuestion('Under Rs. 3,000 instead', catalog, '2026-12-05');
  const result = combineFilters(initial, followUp, { area: 'Unknown neighborhood' }, catalog);
  assert.equal(result.budget, 300_000);
  assert.equal(result.city, 'Lahore');
  assert.equal(result.cuisine, 'Italian');
  assert.equal(result.area, null);
});
