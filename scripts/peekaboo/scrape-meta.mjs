import { createPeekabooClient, writeJson } from './client.mjs';

const client = await createPeekabooClient();
const categories = await client.post('/api/v7/category', { limit: 300, offset: 0 });

const sources = [];
const seenSources = new Set();
for (let offset = 0; ; offset += 100) {
  const page = await client.post('/api/v6/sourceEntities', { limit: 100, offset });
  const batch = Array.isArray(page) ? page : page.sourceEntities ?? [];
  if (!batch.length) break;
  for (const item of batch) {
    if (!seenSources.has(item.id)) {
      seenSources.add(item.id);
      sources.push(item);
    }
  }
  if (batch.length < 100) break;
}

const meta = {
  source: 'https://peekaboo.guru/karachi',
  scrapedAt: new Date().toISOString(),
  city: client.city,
  categories,
  sources,
};

await writeJson('data/karachi/peekaboo-meta.json', meta);
console.log(`Saved ${categories.length} categories and ${sources.length} sources to data/karachi/peekaboo-meta.json`);
