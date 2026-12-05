import express from 'express';
import { branches, cardProducts, offers } from './demo-catalog.js';
import { compareDeals } from './deals.js';

export const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '8kb' }));

const knownCardProducts = new Set(cardProducts.map(({ id }) => id));
const validCurrencyAmount = (value) =>
  Number.isSafeInteger(value) && value > 0 && value <= 100_000_000;

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

app.get('/api/catalog', (_request, response) => {
  response.json({ demo: true, currency: 'PKR', branches, cardProducts });
});

app.post('/api/deals/compare', (request, response) => {
  const { cardProductIds, subtotal, diningDate, branchId, area, cuisine, budget } = request.body ?? {};
  if (
    !Array.isArray(cardProductIds) ||
    cardProductIds.length === 0 ||
    cardProductIds.length > 20 ||
    !cardProductIds.every((id) => knownCardProducts.has(id)) ||
    !validCurrencyAmount(subtotal) ||
    !validDate(diningDate) ||
    (budget !== undefined && !validCurrencyAmount(budget)) ||
    [branchId, area, cuisine].some((value) => value !== undefined && typeof value !== 'string')
  ) {
    return response.status(400).json({
      error: 'Provide known card product IDs, a positive subtotal in paisa, and a valid YYYY-MM-DD dining date. Optional filters are branchId, area, cuisine, and budget in paisa.',
    });
  }

  if (branchId !== undefined && !branches.some(({ id }) => id === branchId)) {
    return response.status(404).json({ error: 'Unknown branch ID.' });
  }

  const results = branches
    .filter((branch) =>
      (branchId === undefined || branch.id === branchId) &&
      (area === undefined || branch.area.toLowerCase() === area.trim().toLowerCase()) &&
      (cuisine === undefined || branch.cuisine.toLowerCase() === cuisine.trim().toLowerCase())
    )
    .map((branch) => {
      const deals = compareDeals({ branch, offers, cardProductIds, subtotal, diningDate })
        .filter((deal) => budget === undefined || deal.estimatedTotal <= budget);
      return { branch, deals };
    })
    .filter(({ deals }) => deals.length > 0)
    .sort((a, b) => b.deals[0].estimatedSavings - a.deals[0].estimatedSavings ||
      a.deals[0].estimatedTotal - b.deals[0].estimatedTotal ||
      a.branch.id.localeCompare(b.branch.id));

  response.json({ demo: true, currency: 'PKR', results });
});

app.use((error, _request, response, next) => {
  if (error.type === 'entity.parse.failed') {
    return response.status(400).json({ error: 'Invalid JSON.' });
  }
  if (error.type === 'entity.too.large') {
    return response.status(413).json({ error: 'Request body is too large.' });
  }
  next(error);
});
