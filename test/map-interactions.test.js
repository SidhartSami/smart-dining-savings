import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupMapRows } from '../src/map-clusters.js';
import { inBounds, karachiBounds } from '../src/karachi-map.js';
import { mapLocationError, readMapLocation } from '../src/map-location.js';
import { assembleMapCatalog } from '../src/map-catalog.js';
import { indexMapRows } from '../src/map-viewport.js';

test('clustering represents every venue even when many share a coordinate', () => {
  const rows = Array.from({ length: 240 }, (_, index) => ({
    place: { id: String(index), lat: index < 235 ? 24.865 : 24.93, lon: 67.062 },
    offers: index === 3 ? [{}] : [],
  }));
  const groups = groupMapRows(rows, ({ lat, lon }) => ({ x: lat * 1000, y: lon * 1000 }), 34, '0');
  assert.equal(groups.flatMap((group) => group.rows).length, rows.length);
  assert.equal(groups.find(({ rows: group }) => group.some(({ place }) => place.id === '0')).rows.length, 1);
  assert.equal(groups.find(({ hasOffer }) => hasOffer).rows.length, 234);
});

test('viewport indexing returns the same catalog pins as a full scan', () => {
  const rows = assembleMapCatalog().places.map((place) => ({ place, offers: place.offers }));
  const index = indexMapRows(rows);
  for (const bounds of [karachiBounds, [24.845, 67.045, 24.88, 67.078], [24.74, 66.81, 24.8, 66.96], [30, 65, 31, 68]]) {
    const expected = rows.filter(({ place }) => inBounds(place, bounds));
    assert.deepEqual(new Set(index.within(bounds)), new Set(expected));
  }
  assert.equal(index.get(rows[0].place.id), rows[0]);
  assert.deepEqual(indexMapRows([]).within(karachiBounds), []);
});

test('location falls back to a more precise request after a timeout', async () => {
  const calls = [];
  const result = await readMapLocation({
    getCurrentPosition(success, failure, options) {
      calls.push(options.enableHighAccuracy);
      if (calls.length === 1) failure({ code: 3 });
      else success({ coords: { latitude: 24.865, longitude: 67.062, accuracy: 45 } });
    },
  });
  assert.deepEqual(calls, [false, true]);
  assert.deepEqual(result, { lat: 24.865, lon: 67.062, accuracy: 45 });
});

test('denied browser permission gets a useful message without a duplicate request', async () => {
  const error = { code: 1 };
  let count = 0;
  await assert.rejects(readMapLocation({
    getCurrentPosition(_success, failure) {
      count++;
      failure(error);
    },
  }), (failure) => failure === error);
  assert.equal(count, 1);
  assert.match(mapLocationError(error), /browser settings/);
});
