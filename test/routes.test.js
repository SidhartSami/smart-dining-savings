import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { GET } from '../app/api/catalog/route.js';
import { POST } from '../app/api/deals/compare/route.js';
import { database } from '../src/db.js';
import { today } from '../src/display.js';

delete process.env.DATABASE_URL;
process.env.DEMO_DATA = '1';
process.env.DINING_DATA_DIR = 'memory://';
after(async () => (await database()).close());

const body = {
  cardProductIds: ['crescent-platinum', 'summit-signature'],
  subtotal: 500_000,
  diningDate: today(),
  cuisine: 'italian',
};

function compare(payload) {
  return POST(new Request('http://example.test/api/deals/compare', {
    method: 'POST', body: JSON.stringify(payload),
  }));
}

test('Next.js routes share the demo catalog and filter by actual payable budget', async () => {
  const catalog = await (await GET()).json();
  assert.equal(catalog.demo, true);
  assert.equal(catalog.cardProducts.length, 3);
  const response = await compare({ ...body, budget: 450_000 });
  assert.equal(response.status, 200);
  const { results } = await response.json();
  assert.deepEqual(results.map(({ branch, deals }) =>
    [branch.id, deals.map(({ id }) => id)]), [['olive-table', ['olive-signature']]]);
});

test('comparison rejects impossible dates, unknown products, and oversized bodies', async () => {
  assert.equal((await compare({ ...body, diningDate: '2026-02-30' })).status, 400);
  assert.equal((await compare({ ...body, cardProductIds: ['unknown'] })).status, 400);
  assert.equal((await compare({ ...body, extra: 'x'.repeat(8192) })).status, 413);
});
