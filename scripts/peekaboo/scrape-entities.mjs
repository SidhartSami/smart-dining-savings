import { readFile } from 'node:fs/promises';
import { createPeekabooClient, mapPool, writeJson } from './client.mjs';

const client = await createPeekabooClient();
const dealsData = JSON.parse(await readFile('data/karachi/peekaboo-deals.json', 'utf8'));

const byId = new Map();
let total = 0;
for (let offset = 0; ; offset += 500) {
  const page = await client.post('/api/v8/entities', {
    limit: 500,
    offset,
    categoryIds: [1],
    sortType: 'trending',
    targetEntities: '_all',
    sourceEntityId: '_all',
    atlId: '_all',
  });
  total = page.total ?? total;
  const batch = page.entities ?? [];
  if (!batch.length) break;
  for (const entity of batch) {
    if (!byId.has(entity.id)) byId.set(entity.id, entity);
  }
  if (!page.nextPage || batch.length < 500) break;
}

const dealCounts = new Map();
for (const deal of dealsData.deals) {
  dealCounts.set(deal.targetEntityId, (dealCounts.get(deal.targetEntityId) ?? 0) + 1);
}

// Fetch rich detail (tags, keywords, phone) for entities with deals or top popular brands.
const detailIds = [...byId.values()]
  .filter((e) => (e.stats?.partnerOffers || 0) > 0 || dealCounts.has(e.id))
  .map((e) => e.id);

// Include any targetEntityId from deals not returned by Food category paging.
for (const id of dealCounts.keys()) {
  if (!byId.has(id)) detailIds.push(id);
}

const details = await mapPool(detailIds, 16, async (entityId) => {
  try {
    return { entityId, detail: await client.post('/api/v8/entity/detail', { entityId }) };
  } catch {
    return { entityId, detail: null };
  }
});

for (const { entityId, detail } of details) {
  if (!detail) continue;
  const existing = byId.get(entityId) ?? { id: entityId };
  byId.set(entityId, {
    ...existing,
    name: detail.name ?? existing.name,
    slug: detail.slug ?? existing.slug,
    description: detail.description ?? existing.description,
    rating: detail.rating ?? existing.rating,
    keywords: detail.keywords ?? '',
    contactNumber: detail.contactNumber ?? [],
    tags: (detail.tags ?? []).map((t) => t.tag),
    richContent: detail.richContent ?? existing.richContent,
  });
}

// Also mark food tag memberships from category tags for fast/cafe classification across all entities.
const meta = JSON.parse(await readFile('data/karachi/peekaboo-meta.json', 'utf8'));
const foodTags = meta.categories.find((c) => c.id === 1)?.tags?.tags ?? [];
for (const tag of foodTags) {
  for (let offset = 0; ; offset += 500) {
    const page = await client.post('/api/v8/entities', {
      limit: 500,
      offset,
      categoryIds: [1],
      tagIds: [tag.id],
      sortType: 'trending',
      targetEntities: '_all',
      sourceEntityId: '_all',
      atlId: '_all',
    });
    const batch = page.entities ?? [];
    for (const item of batch) {
      const entity = byId.get(item.id);
      if (entity) {
        entity.tags = [...new Set([...(entity.tags ?? []), tag.tag])];
      }
    }
    if (!page.nextPage || batch.length < 500) break;
  }
}

const entities = [...byId.values()].map((e) => ({
  id: e.id,
  name: e.name,
  slug: e.slug,
  rating: e.rating ?? 0,
  description: e.description ?? '',
  keywords: e.keywords ?? '',
  tags: e.tags ?? [],
  contactNumber: e.contactNumber ?? [],
  logo: e.richContent?.logo?.content ?? null,
  cover: e.richContent?.cover?.content?.[0] ?? null,
  nearestBranch: e.nearestBranch ?? null,
  online: Boolean(e.online),
  branchCount: e.stats?.branches ?? 0,
  partnerOffers: e.stats?.partnerOffers ?? 0,
  maxDiscount: e.stats?.maxDiscount ?? 0,
}));

await writeJson('data/karachi/peekaboo-entities.json', {
  source: 'https://peekaboo.guru/karachi',
  scrapedAt: new Date().toISOString(),
  totalReported: total,
  saved: entities.length,
  entities,
});
console.log(`Saved ${entities.length} Karachi food entities (reported=${total}, detailed=${details.length})`);
