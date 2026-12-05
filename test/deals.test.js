import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import { app } from '../src/app.js';
import { compareDeals } from '../src/deals.js';
import { branches, offers } from '../src/demo-catalog.js';

const input = {
  branch: branches[0],
  offers,
  cardProductIds: ['demo-platinum', 'demo-signature'],
  subtotal: 500_000,
  diningDate: '2026-12-05',
};

test('ranks capped offers by cash savings and includes service in the estimate', () => {
  const deals = compareDeals(input);
  assert.deepEqual(deals.map(({ id, discount, estimatedTotal, estimatedSavings }) =>
    [id, discount, estimatedTotal, estimatedSavings]), [
    ['olive-signature', 100_000, 420_000, 105_000],
    ['olive-platinum', 50_000, 472_500, 52_500],
  ]);
});

test('checks card product, branch, minimum spend, validity, and eligible weekdays', () => {
  assert.deepEqual(compareDeals({ ...input, cardProductIds: ['demo-platinum'] })
    .map(({ id }) => id), ['olive-platinum']);
  assert.equal(compareDeals({ ...input, subtotal: 199_999 }).length, 0);
  assert.equal(compareDeals({ ...input, subtotal: 200_000, diningDate: '2026-12-31' }).length, 2);
  assert.equal(compareDeals({ ...input, diningDate: '2027-01-01' }).length, 0);
  assert.equal(compareDeals({ ...input, offers: [{ ...offers[0], weekdays: [1] }] }).length, 0);
});

test('applies service and tax in the documented order', () => {
  const branch = { ...input.branch, serviceChargeBps: 1000, taxBps: 500 };
  const [deal] = compareDeals({ ...input, branch });
  assert.equal(deal.estimatedTotal, 462_000);
  assert.equal(deal.estimatedSavings, 115_500);
});

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve, reject) => {
  server.close((error) => error ? reject(error) : resolve());
}));

function compare(body) {
  return fetch(`${baseUrl}/api/deals/compare`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

test('serves demo data and filters the comparison by cuisine and payable budget', async () => {
  const catalog = await fetch(`${baseUrl}/api/catalog`).then((response) => response.json());
  assert.equal(catalog.demo, true);
  assert.equal(catalog.cardProducts.length, 2);

  const response = await compare({
    cardProductIds: input.cardProductIds,
    subtotal: input.subtotal,
    diningDate: input.diningDate,
    cuisine: 'Italian',
    budget: 450_000,
  });
  assert.equal(response.status, 200);
  const { results } = await response.json();
  assert.deepEqual(results.map(({ branch, deals }) =>
    [branch.id, deals.map(({ id }) => id)]), [['olive-table', ['olive-signature']]]);
});

test('rejects impossible calendar dates and unknown card products', async () => {
  const body = { cardProductIds: input.cardProductIds, subtotal: input.subtotal };
  assert.equal((await compare({ ...body, diningDate: '2026-02-30' })).status, 400);
  assert.equal((await compare({
    ...body, diningDate: input.diningDate, cardProductIds: ['unknown'],
  })).status, 400);
});
