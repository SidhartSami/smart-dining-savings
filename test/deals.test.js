import assert from 'node:assert/strict';
import { test } from 'node:test';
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

test('uses the full percentage when the offer has no cap', () => {
  const [deal] = compareDeals({ ...input, offers: [{ ...offers[0], cap: null }] });
  assert.equal(deal.discount, 150_000);
});
