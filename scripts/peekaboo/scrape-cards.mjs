import { readFile } from 'node:fs/promises';
import { createPeekabooClient, mapPool, writeJson } from './client.mjs';

const meta = JSON.parse(await readFile('data/karachi/peekaboo-meta.json', 'utf8'));
const client = await createPeekabooClient();

const cardGroups = await mapPool(meta.sources, 6, async (source) => {
  const cards = [];
  for (let offset = 0; ; offset += 200) {
    const page = await client.get(`/api/sourceEntity/${source.id}/associationType/_all`, {
      entity: source.name,
      limit: 200,
      offset,
    });
    const batch = Array.isArray(page) ? page : [];
    cards.push(...batch);
    if (batch.length < 200) break;
  }
  return { source, cards };
});

const cards = [];
const seenTypeIds = new Set();
for (const { source, cards: batch } of cardGroups) {
  for (const item of batch) {
    if (seenTypeIds.has(item.typeId)) continue;
    seenTypeIds.add(item.typeId);
    cards.push({
      typeId: item.typeId,
      associationId: item.associationId,
      sourceEntityId: item.sourceEntityId ?? source.sourceEntityId,
      entityId: item.entityId ?? source.id,
      bank: item.entityName ?? source.name,
      name: item.typeName,
      cardType: item.cardType || null,
      image: item.image || null,
      dealCount: item.dealCount ?? 0,
    });
  }
}

await writeJson('data/karachi/peekaboo-cards.json', {
  source: 'https://peekaboo.guru/karachi',
  scrapedAt: new Date().toISOString(),
  total: cards.length,
  cards,
});
console.log(`Saved ${cards.length} card products across ${meta.sources.length} issuers to data/karachi/peekaboo-cards.json`);
