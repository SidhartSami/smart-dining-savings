import assert from 'node:assert/strict';
import { test } from 'node:test';
import { distanceKm, inBounds, karachiBounds, karachiCenter, mapResults, matchingOffers } from '../src/karachi-map.js';
import { assembleMapCatalog } from '../src/map-catalog.js';

const catalog = assembleMapCatalog();
const date = '2026-12-05';

test('Karachi map places have unique valid pins and offer card products', () => {
  assert.ok(catalog.places.length >= 4700);
  assert.equal(new Set(catalog.places.map(({ id }) => id)).size, catalog.places.length);
  const cards = new Set(catalog.cards.map(({ id }) => id));
  assert.ok(catalog.places.every((place) => inBounds(place, karachiBounds)));
  assert.ok(catalog.places.every((place) => place.offers.every((offer) =>
    (!offer.source || offer.source.startsWith('https://')) && offer.cardIds.every((id) => cards.has(id)))));
  assert.equal(inBounds({ lat: 31.55, lon: 74.34 }, karachiBounds), false);
  assert.equal(distanceKm(karachiCenter, karachiCenter), 0);
});

test('a guest can match a selected card without hiding unrelated place search', () => {
  const filters = { term: 'mizaaj', filter: 'offers', date, center: karachiCenter };
  const [match] = mapResults(catalog.places, { ...filters, selected: ['meezan-visa-infinite'] });
  assert.equal(match.place.name, 'Mizaaj Restaurant');
  assert.deepEqual(match.offers.map(({ rate, cap }) => [rate, cap]), [[30, 5000]]);
  assert.equal(mapResults(catalog.places, { ...filters, selected: ['bankislami-paypak'] }).length, 0);
  assert.equal(mapResults(catalog.places, { ...filters, filter: 'all', selected: ['bankislami-paypak'] }).length, 1);
});

test('offer dates are inclusive when published and expired offers are excluded', () => {
  const item = { offers: [{ id: 'one', cardIds: ['card'], startsOn: '2026-12-01', endsOn: date }] };
  assert.equal(matchingOffers(item, ['card'], date).length, 1);
  assert.equal(matchingOffers(item, ['card'], '2026-12-06').length, 0);
  assert.equal(matchingOffers(item, ['card'], '2026-11-30').length, 0);
});
