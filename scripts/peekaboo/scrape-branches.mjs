import { readFile } from 'node:fs/promises';
import { createPeekabooClient, mapPool, writeJson } from './client.mjs';

const entitiesData = JSON.parse(await readFile('data/karachi/peekaboo-entities.json', 'utf8'));
const dealsData = JSON.parse(await readFile('data/karachi/peekaboo-deals.json', 'utf8'));
const dealEntityIds = new Set(dealsData.deals.map((d) => d.targetEntityId));

const targets = entitiesData.entities.filter((e) => e.branchCount > 0 || dealEntityIds.has(e.id));
const client = await createPeekabooClient();

let done = 0;
const groups = await mapPool(targets, 24, async (entity) => {
  const branches = [];
  for (let offset = 0; ; offset += 200) {
    const res = await client.post('/api/v6/entity/branch/_all', {
      entityId: entity.id,
      entity: entity.name,
      entityName: entity.name,
      limit: 200,
      offset,
      openNow: 'false',
      isOpenOnTop: 'false',
    });
    const batch = res.branches ?? [];
    branches.push(...batch);
    if (batch.length < 200 || branches.length >= (res.totalBranches ?? batch.length)) break;
  }
  done++;
  if (done % 500 === 0 || done === targets.length) {
    console.log(`Branches progress: ${done}/${targets.length}`);
  }
  return { entityId: entity.id, branches };
});

const byId = new Map();
for (const { entityId, branches } of groups) {
  for (const b of branches) {
    if (byId.has(b.id)) continue;
    const lat = Number(b.latitude);
    const lon = Number(b.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    byId.set(b.id, {
      id: b.id,
      entityId,
      name: b.name?.trim() || '',
      address: b.address?.trim() || '',
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6)),
      timings: b.timings || null,
      everyDayTimings: b.everyDayTimngs || b.everyDayTimings || null,
      contactNumber: b.contactNumber || null,
      amenities: Object.keys(b.amenities ?? {}),
      isVerified: Boolean(b.isVerified),
    });
  }
}

const branches = [...byId.values()];
await writeJson('data/karachi/peekaboo-branches.json', {
  source: 'https://peekaboo.guru/karachi',
  scrapedAt: new Date().toISOString(),
  entitiesQueried: targets.length,
  total: branches.length,
  branches,
});
console.log(`Saved ${branches.length} branches from ${targets.length} entities to data/karachi/peekaboo-branches.json`);
