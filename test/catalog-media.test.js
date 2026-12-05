import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { test } from 'node:test';
import { cardArtworkPath, issuerArtworkPage } from '../src/card-artwork.js';
import { photoForOffer, photoForPlace } from '../src/karachi-photos.js';
import { assembleMapCatalog } from '../src/map-catalog.js';

const catalog = assembleMapCatalog();
const publicAsset = (path) => new URL(`../public${path}`, import.meta.url);

test('every catalog card has a local PNG and unsafe image paths are rejected', async () => {
  await Promise.all(catalog.cards.map(({ id }) => {
    const path = cardArtworkPath(id);
    assert.ok(path);
    return access(publicAsset(path));
  }));
  assert.equal(cardArtworkPath('../somewhere'), null);
  assert.equal(issuerArtworkPage({ bank: 'Meezan Bank', name: 'Visa Infinite Debit' }),
    'https://www.meezanbank.com/visa-infinite-debit-card/');
});

test('every venue and brand offer has a local photo and stock is labeled', async () => {
  const paths = new Set();
  for (const place of catalog.places) {
    const photo = photoForPlace(place);
    assert.ok(photo.label);
    paths.add(photo.src);
    for (const offer of place.offers) {
      if (offer.cardIds.length) continue;
      const offerPhoto = photoForOffer(offer, place);
      assert.ok(offerPhoto.label);
      paths.add(offerPhoto.src);
    }
  }
  await Promise.all([...paths].map((path) => access(publicAsset(path))));
  assert.equal(photoForPlace({ name: 'Laal Qilla', category: 'restaurant' }).credit, 'S. Anwer S. Razvi (Zainubrazvi)');
  const example = photoForOffer({ label: 'Beef burger combo' }, { name: 'Example Café', category: 'cafe' });
  assert.equal(example.label, 'Illustrative photo');
  assert.equal(example.src, '/karachi-photos/burger.jpg');
});
