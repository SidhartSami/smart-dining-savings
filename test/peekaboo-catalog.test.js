import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inBounds, karachiBounds, unpackMapCatalog } from '../src/karachi-map.js';
import { assembleMapCatalog, packMapCatalog } from '../src/map-catalog.js';
import { CARD_ID_ALIASES, loadPeekabooCatalog } from '../src/peekaboo-catalog.js';

const catalog = loadPeekabooCatalog();

test('Peekaboo Karachi catalog loads valid branches and offers without their original links', () => {
  assert.ok(catalog.places.length > 6000);
  assert.ok(catalog.cards.length > 200);
  const cardSet = new Set([...catalog.cards.map((c) => c.id), ...CARD_ID_ALIASES.values()]);

  let placesWithOffers = 0;
  for (const place of catalog.places) {
    assert.ok(inBounds(place, karachiBounds), `Out-of-bounds place: ${place.id}`);
    assert.ok(['restaurant', 'cafe', 'fast_food'].includes(place.category));
    assert.equal(place.locationSource, undefined);
    if (place.offers.length) placesWithOffers++;
    for (const offer of place.offers) {
      assert.equal(offer.source, undefined);
      assert.ok(offer.cardIds.every((id) => cardSet.has(id)), `Unknown card ID in ${offer.id}`);
    }
  }
  assert.ok(placesWithOffers > 1000);
});

test('Kababjees branches preserve branch-level Peekaboo offers and details', () => {
  const doDarya = catalog.places.find((p) => p.name === 'Kababjees' && p.area === 'Do Darya');
  assert.ok(doDarya);
  assert.ok(doDarya.offers.length >= 50);
  assert.ok(doDarya.address.includes('Do Darya'));
  assert.ok(doDarya.hours);
});

test('packed catalog round-trips all places and offers cleanly', () => {
  const full = assembleMapCatalog();
  const packed = packMapCatalog(full);
  assert.doesNotMatch(JSON.stringify(packed), /https?:\/\/[^/"\s]*peekaboo\.guru\b/i);
  const unpacked = unpackMapCatalog(packed);
  assert.equal(unpacked.places.length, full.places.length);
  assert.equal(unpacked.cards.length, full.cards.length);
  const doDarya = unpacked.places.find((p) => p.name === 'Kababjees' && p.area === 'Do Darya');
  assert.ok(doDarya.offers.length >= 50);
});
