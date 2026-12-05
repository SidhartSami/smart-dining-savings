import { inBounds } from './karachi-map.js';

// Two hundredths of a degree is roughly two kilometres in Karachi.
const bucketSize = 0.02;
const bucket = (coordinate) => Math.floor(coordinate / bucketSize);
const key = (lat, lon) => `${lat}:${lon}`;

export function indexMapRows(rows) {
  const cells = new Map();
  const byId = new Map();
  let minLat = Infinity;
  let minLon = Infinity;
  let maxLat = -Infinity;
  let maxLon = -Infinity;

  for (const row of rows) {
    const { id, lat, lon } = row.place;
    const y = bucket(lat);
    const x = bucket(lon);
    const cell = key(y, x);
    if (!cells.has(cell)) cells.set(cell, []);
    cells.get(cell).push(row);
    byId.set(id, row);
    minLat = Math.min(minLat, y);
    minLon = Math.min(minLon, x);
    maxLat = Math.max(maxLat, y);
    maxLon = Math.max(maxLon, x);
  }

  return {
    get: (id) => byId.get(id),
    within(bounds) {
      const [south, west, north, east] = bounds.map(bucket);
      const visible = [];
      for (let y = Math.max(minLat, south); y <= Math.min(maxLat, north); y++) {
        for (let x = Math.max(minLon, west); x <= Math.min(maxLon, east); x++) {
          const entries = cells.get(key(y, x));
          if (!entries) continue;
          for (const row of entries) {
            if (inBounds(row.place, bounds)) visible.push(row);
          }
        }
      }
      return visible;
    },
  };
}
