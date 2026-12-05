import { createPeekabooClient, writeJson } from './client.mjs';

const client = await createPeekabooClient();

async function fetchDeals(associatedDeals) {
  const byId = new Map();
  let total = 0;
  for (let offset = 0; ; offset += 250) {
    const page = await client.post('/api/v8/entity/deals', {
      limit: '250',
      offset: String(offset),
      skipGlobalDeals: false,
      associatedDeals,
      sourceEntityId: '_all',
      atlId: '_all',
      categoryIds: [1],
    });
    total = page.total ?? total;
    const batch = page.deals ?? [];
    if (!batch.length) break;
    for (const deal of batch) {
      if (byId.has(deal.dealId)) continue;
      byId.set(deal.dealId, {
        dealId: deal.dealId,
        kind: associatedDeals ? 'card' : 'brand',
        title: deal.title,
        percentageValue: deal.percentageValue ?? 0,
        startDate: deal.startDate ?? null,
        endDate: deal.endDate ?? null,
        orderType: deal.orderType ?? null,
        targetEntityId: deal.targetEntityId,
        targetEntityName: deal.targetEntityName ?? null,
        sourceEntityId: deal.sourceEntityId ?? null,
        sourceOriginalId: deal.sourceOriginalId ?? null,
        sourceEntityName: deal.sourceEntityName ?? null,
        targetBranches: deal.targetBranches ?? {},
        associations: (deal.associations ?? []).map((a) => ({
          typeId: a.typeId,
          name: a.name,
        })),
        description: deal.description ?? '',
        image: deal.image ?? null,
        onlineAvailable: Boolean(deal.onlineAvailable),
      });
    }
    if (batch.length < 250 || byId.size >= total) break;
  }
  return { total, deals: [...byId.values()] };
}

const [associated, brand] = await Promise.all([fetchDeals(true), fetchDeals(false)]);
const deals = [...associated.deals, ...brand.deals];

await writeJson('data/karachi/peekaboo-deals.json', {
  source: 'https://peekaboo.guru/karachi',
  scrapedAt: new Date().toISOString(),
  totals: { associated: associated.total, brand: brand.total, saved: deals.length },
  deals,
});

console.log(`Saved ${deals.length} deals (associated=${associated.deals.length}/${associated.total}, brand=${brand.deals.length}/${brand.total})`);
