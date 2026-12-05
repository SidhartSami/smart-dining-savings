import { loadCatalog } from '../../../src/catalog.js';

export async function GET() {
  const { restaurants, cards } = await loadCatalog();
  return Response.json({
    currency: 'PKR',
    demo: restaurants.length > 0 && restaurants.every(({ demo }) => demo),
    branches: restaurants.map(({ offers, ...restaurant }) => restaurant),
    cardProducts: cards.map((card) => ({ ...card, label: `${card.bank} ${card.name}` })),
  });
}
