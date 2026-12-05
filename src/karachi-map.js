export const karachiCenter = { lat: 24.865, lon: 67.062 };
export const karachiBounds = [24.75, 66.88, 25.09, 67.38];

export const foodLabels = { restaurant: 'Restaurant', cafe: 'Café', fast_food: 'Fast food' };
export const placeNameKey = (name) =>
  name.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const searchCache = new WeakMap();
function searchKey(place) {
  let cached = searchCache.get(place);
  if (cached === undefined) {
    cached = placeNameKey([place.name, place.area, place.address, place.cuisine, foodLabels[place.category]].filter(Boolean).join(' '));
    searchCache.set(place, cached);
  }
  return cached;
}

export function inBounds(place, [south, west, north, east]) {
  return place.lat >= south && place.lat <= north && place.lon >= west && place.lon <= east;
}

export function distanceKm(a, b) {
  const radians = Math.PI / 180;
  const latitude = (b.lat - a.lat) * radians;
  const longitude = (b.lon - a.lon) * radians;
  const angle = Math.sin(latitude / 2) ** 2 +
    Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin(longitude / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(angle, 1)));
}

export function matchingOffers(place, selected, date) {
  return place.offers.filter((offer) =>
    (!offer.startsOn || offer.startsOn <= date) &&
    (!offer.endsOn || offer.endsOn >= date) &&
    (!selected.length || offer.cardIds.some((id) => selected.includes(id))));
}

export function filterMapRows(places, { term, filter, date, selected }) {
  const terms = placeNameKey(term).split(' ').filter(Boolean);
  return places.flatMap((place) => {
    if (terms.length) {
      const search = searchKey(place);
      if (!terms.every((word) => search.includes(word))) return [];
    }
    if (filter === 'cafe' && place.category !== 'cafe') return [];
    if (filter === 'restaurant' && place.category !== 'restaurant') return [];
    if (filter === 'fast_food' && place.category !== 'fast_food') return [];
    const offers = matchingOffers(place, selected, date);
    if (filter === 'offers' && !offers.length) return [];
    return [{ place, offers }];
  });
}

export function rankMapRows(rows, center) {
  return rows.map((row) => ({ ...row, distance: distanceKm(center, row.place) }))
    .sort((a, b) => a.distance - b.distance || a.place.name.localeCompare(b.place.name));
}

export function mapResults(places, { center, ...filters }) {
  return rankMapRows(filterMapRows(places, filters), center);
}

export function discountLabel(offer) {
  return offer.rate ? `${offer.upTo ? 'Up to ' : ''}${offer.rate}% off` : offer.label;
}

export function unpackMapCatalog(catalog) {
  if (!catalog?.offersById) return catalog;
  return {
    cards: catalog.cards,
    places: catalog.places.map(({ offerIds, offers, ...place }) => ({
      ...place,
      offers: offers ?? (offerIds ?? []).map((id) => catalog.offersById[id]).filter(Boolean),
    })),
  };
}
