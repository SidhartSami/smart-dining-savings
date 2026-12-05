import snapshot from '../data/karachi/places.json' with { type: 'json' };
import { bankOffers, mapCards } from '../data/karachi/bank-offers.js';
import { merchantPlaces } from '../data/karachi/merchant-places.js';
import { distanceKm, placeNameKey } from './karachi-map.js';
import { loadPeekabooCatalog } from './peekaboo-catalog.js';

function indexOffersByName(offers) {
  const byName = new Map();
  for (const { names, ...offer } of offers) {
    for (const name of names) {
      const key = placeNameKey(name);
      const entries = byName.get(key) ?? [];
      entries.push(offer);
      byName.set(key, entries);
    }
  }
  return byName;
}

function mergeOfferLists(curated, peekaboo) {
  if (!curated.length) return peekaboo;
  const covered = new Set();
  for (const offer of curated) {
    for (const cardId of offer.cardIds) covered.add(`${cardId}:${offer.rate ?? offer.label}`);
  }
  const extra = peekaboo.filter((offer) =>
    !offer.cardIds.length || offer.cardIds.some((cardId) => !covered.has(`${cardId}:${offer.rate ?? offer.label}`)));
  return [...curated, ...extra];
}

export function assembleMapCatalog(places, offers) {
  if (places !== undefined || offers !== undefined) {
    const byName = indexOffersByName(offers ?? bankOffers);
    return {
      cards: mapCards,
      places: (places ?? [...snapshot.places, ...merchantPlaces])
        .map((place) => ({ ...place, offers: byName.get(placeNameKey(place.name)) ?? [] })),
    };
  }

  const peekaboo = loadPeekabooCatalog();
  const byName = indexOffersByName(bankOffers);
  const cardsById = new Map();
  for (const card of [...mapCards, ...peekaboo.cards]) {
    if (!cardsById.has(card.id)) cardsById.set(card.id, card);
  }
  const cards = [...cardsById.values()].sort((a, b) => a.bank.localeCompare(b.bank) || a.name.localeCompare(b.name));

  const pkbPlaces = peekaboo.places.map((place) => ({ ...place }));
  const pkbByName = new Map();
  for (const place of pkbPlaces) {
    const key = placeNameKey(place.name);
    const list = pkbByName.get(key) ?? [];
    list.push(place);
    pkbByName.set(key, list);
  }

  const mergedPkb = new Set();
  const extraPlaces = [];
  for (const place of [...merchantPlaces, ...snapshot.places]) {
    const key = placeNameKey(place.name);
    const curated = byName.get(key) ?? [];
    const match = (pkbByName.get(key) ?? []).find((candidate) => distanceKm(place, candidate) <= 0.6);
    if (match) {
      if (place.website && !match.website) match.website = place.website;
      if (place.hours && !match.hours) match.hours = place.hours;
      if (place.cuisine && !match.cuisine) match.cuisine = place.cuisine;
      if (!mergedPkb.has(match.id) && curated.length) {
        match.offers = mergeOfferLists(curated, match.offers);
        mergedPkb.add(match.id);
      }
      continue;
    }
    extraPlaces.push({ ...place, offers: curated });
  }

  for (const place of pkbPlaces) {
    if (mergedPkb.has(place.id)) continue;
    const curated = byName.get(placeNameKey(place.name));
    if (curated?.length) place.offers = mergeOfferLists(curated, place.offers);
  }

  return { cards, places: [...pkbPlaces, ...extraPlaces] };
}

export function packMapCatalog(catalog = assembleMapCatalog()) {
  const offersById = {};
  const places = catalog.places.map(({ offers, ...place }) => {
    if (!offers?.length) return place;
    const offerIds = [];
    for (const offer of offers) {
      offersById[offer.id] = offer;
      offerIds.push(offer.id);
    }
    return { ...place, offerIds };
  });
  return { cards: catalog.cards, offersById, places };
}
