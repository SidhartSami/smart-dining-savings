import { rows } from './db.js';
import { compareDeals, payable } from './deals.js';
import { today } from './display.js';

export async function loadCatalog(accountId = null, date = today()) {
  const [restaurants, offers, cards, saved, preferences, favorites] = await Promise.all([
    rows(`SELECT id,name,city,area,cuisine,description,price,image,demo,
                 service_bps AS "serviceChargeBps", tax_bps AS "taxBps"
          FROM restaurants WHERE status = 'published' ORDER BY name`),
    rows(`SELECT offers.id, restaurant_id AS "branchId", card_id AS "cardProductId",
                 discount_bps AS "discountBps", cap, minimum_spend AS "minimumSpend",
                 starts_on::text AS "startsOn", ends_on::text AS "endsOn", weekdays, terms,
                 verified_at::date::text AS "verifiedOn"
          FROM offers JOIN card_products ON card_products.id = offers.card_id
          WHERE status = 'published' AND active AND ends_on >= $1::date`, [date]),
    rows('SELECT id,bank,name FROM card_products WHERE active ORDER BY bank,name'),
    accountId ? rows('SELECT card_id FROM saved_cards WHERE account_id = $1', [accountId]) : [],
    accountId ? rows('SELECT city,cuisine FROM preferences WHERE account_id = $1', [accountId]) : [],
    accountId ? rows('SELECT restaurant_id FROM favorites WHERE account_id = $1', [accountId]) : [],
  ]);
  const activeCardIds = new Set(cards.map(({ id }) => id));
  const byRestaurant = new Map();
  for (const offer of offers) {
    if (!activeCardIds.has(offer.cardProductId)) continue;
    const list = byRestaurant.get(offer.branchId) ?? [];
    list.push(offer);
    byRestaurant.set(offer.branchId, list);
  }
  return {
    restaurants: restaurants.map((restaurant) => ({
      ...restaurant,
      offers: byRestaurant.get(restaurant.id) ?? [],
    })),
    cards,
    saved: saved.map(({ card_id }) => card_id),
    preferences: preferences[0],
    favorites: favorites.map(({ restaurant_id }) => restaurant_id),
  };
}

const contains = (value, query) => value.toLowerCase().includes(query.toLowerCase());

export function diningResults(catalog, filters) {
  const { search = '', city = '', cuisine = '', area = '', subtotal, budget, partySize = 1, date = today(),
    cardProductIds = catalog.saved, onlyDeals = false } = filters;
  const weekday = new Date(date).getUTCDay();
  return catalog.restaurants
    .filter((restaurant) =>
      (!search || contains(`${restaurant.name} ${restaurant.area} ${restaurant.city} ${restaurant.cuisine}`, search)) &&
      (!city || restaurant.city.toLowerCase() === city.toLowerCase()) &&
      (!area || restaurant.area.toLowerCase() === area.toLowerCase()) &&
      (!cuisine || restaurant.cuisine.toLowerCase() === cuisine.toLowerCase()))
    .map((restaurant) => {
      const estimatedSubtotal = subtotal ?? restaurant.price * partySize;
      const deals = compareDeals({
        branch: restaurant, offers: restaurant.offers, cardProductIds,
        subtotal: estimatedSubtotal, diningDate: date,
      }).filter((deal) => budget === undefined || deal.estimatedTotal <= budget);
      const estimatedTotal = deals[0]?.estimatedTotal ?? payable(estimatedSubtotal, restaurant);
      const liveOffers = restaurant.offers.filter((offer) =>
        offer.startsOn <= date && offer.endsOn >= date && offer.weekdays.includes(weekday));
      const preferenceScore = Number(restaurant.city === catalog.preferences?.city) * 2 +
        Number(restaurant.cuisine === catalog.preferences?.cuisine);
      return { restaurant, deals, liveOffers, preferenceScore, estimatedTotal };
    })
    .filter(({ deals, estimatedTotal }) =>
      onlyDeals ? deals.length > 0 : budget === undefined || estimatedTotal <= budget)
    .sort((a, b) =>
      (onlyDeals ? 0 : b.preferenceScore - a.preferenceScore) ||
      (b.deals[0]?.estimatedSavings ?? 0) - (a.deals[0]?.estimatedSavings ?? 0) ||
      (a.deals[0]?.estimatedTotal ?? 0) - (b.deals[0]?.estimatedTotal ?? 0) ||
      a.restaurant.name.localeCompare(b.restaurant.name));
}

export function catalogOptions(catalog, field) {
  return [...new Set(catalog.restaurants.map((restaurant) => restaurant[field]))].sort();
}
