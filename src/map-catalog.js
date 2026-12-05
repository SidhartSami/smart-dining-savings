import snapshot from '../data/karachi/places.json' with { type: 'json' };
import { bankOffers, mapCards } from '../data/karachi/bank-offers.js';
import { merchantPlaces } from '../data/karachi/merchant-places.js';
import { placeNameKey } from './karachi-map.js';

export function assembleMapCatalog(places = [...snapshot.places, ...merchantPlaces], offers = bankOffers) {
  const byName = new Map();
  for (const { names, ...offer } of offers) {
    for (const name of names) {
      const key = placeNameKey(name);
      const entries = byName.get(key) ?? [];
      entries.push(offer);
      byName.set(key, entries);
    }
  }
  return {
    cards: mapCards,
    places: places.map((place) => ({ ...place, offers: byName.get(placeNameKey(place.name)) ?? [] })),
  };
}
