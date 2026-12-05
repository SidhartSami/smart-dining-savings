import { z } from 'zod';
import { diningResults, loadCatalog } from '../../../../src/catalog.js';
import { validDay } from '../../../../src/display.js';

const short = z.string().trim().max(90);
const amount = z.number().int().min(0).max(100_000_000);
const requestFields = z.object({
  cardProductIds: z.array(short).min(1).max(30),
  subtotal: amount.positive(),
  diningDate: z.string().refine(validDay),
  branchId: short.optional(),
  city: short.optional(),
  area: short.optional(),
  cuisine: short.optional(),
  budget: amount.optional(),
});

async function readBody(request) {
  if (!request.body) return { status: 400, error: 'Provide a JSON body.' };
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let body = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 8192) {
        await reader.cancel();
        return { status: 413, error: 'Request body is too large.' };
      }
      body += decoder.decode(value, { stream: true });
    }
    return { payload: JSON.parse(body + decoder.decode()) };
  } catch {
    return { status: 400, error: 'Invalid JSON.' };
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request) {
  const body = await readBody(request);
  if (body.error) return Response.json({ error: body.error }, { status: body.status });
  const parsed = requestFields.safeParse(body.payload);
  if (!parsed.success) {
    return Response.json({ error: 'Provide card product IDs, a positive subtotal in paisa, and a valid YYYY-MM-DD dining date.' }, { status: 400 });
  }
  const { branchId, diningDate, ...filters } = parsed.data;
  const catalog = await loadCatalog(null, diningDate);
  const active = new Set(catalog.cards.map(({ id }) => id));
  if (filters.cardProductIds.some((id) => !active.has(id))) {
    return Response.json({ error: 'Unknown card product.' }, { status: 400 });
  }
  const restaurants = branchId === undefined ? catalog.restaurants : catalog.restaurants.filter(({ id }) => id === branchId);
  if (branchId !== undefined && !restaurants.length) return Response.json({ error: 'Unknown branch ID.' }, { status: 404 });
  const results = diningResults({ ...catalog, restaurants }, { ...filters, date: diningDate, onlyDeals: true })
    .map(({ restaurant: { offers, ...branch }, deals }) => ({ branch, deals }));
  return Response.json({ demo: restaurants.length > 0 && restaurants.every(({ demo }) => demo), currency: 'PKR', results });
}
