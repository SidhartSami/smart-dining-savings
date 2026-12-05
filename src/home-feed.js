import { distanceKm, foodLabels, karachiCenter, matchingOffers, placeNameKey, unpackMapCatalog } from './karachi-map.js';
import { today } from './display.js';

function cleanProse(text) {
  return String(text ?? '')
    .replace(/!/g, '')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickBestOffer(offers) {
  let best = null;
  for (const offer of offers) {
    if (!best) {
      best = offer;
      continue;
    }
    const rateA = Number(offer.rate) || 0;
    const rateB = Number(best.rate) || 0;
    if (rateA !== rateB) {
      if (rateA > rateB) best = offer;
      continue;
    }
    const capA = Number(offer.cap) || 0;
    const capB = Number(best.cap) || 0;
    if (capA !== capB) {
      if (capA > capB) best = offer;
      continue;
    }
    if (offer.branchConfirmed && !best.branchConfirmed) {
      best = offer;
    }
  }
  return best;
}

function buildSearchText(place, activeOffers, cardNameById) {
  const parts = [
    place.name,
    place.area,
    place.address,
    place.cuisine,
    foodLabels[place.category],
  ];
  for (const offer of activeOffers) {
    if (offer.issuer) parts.push(offer.issuer);
    for (const cardId of offer.cardIds ?? []) {
      const cardName = cardNameById.get(cardId);
      if (cardName) parts.push(cardName);
    }
  }
  return placeNameKey(parts.filter(Boolean).join(' '));
}

function buildReason({ bestOffer, matchesUserCard, savedCardSet, cardNameById, distance }) {
  const rateText = bestOffer.rate
    ? `${bestOffer.upTo ? 'Up to ' : ''}${bestOffer.rate}% off`
    : cleanProse(bestOffer.label || 'Bank offer');
  const distText = `${distance.toFixed(1)} km`;

  if (matchesUserCard) {
    const offerMatchedId = (bestOffer.cardIds ?? []).find((id) => savedCardSet.has(id));
    const cardLabel = cleanProse(
      (offerMatchedId && cardNameById.get(offerMatchedId)) || bestOffer.issuer || 'your card',
    );
    return `${rateText} with ${cardLabel} · ${distText}`;
  }

  if (distance <= 3) {
    return `${rateText} nearby · ${distText}`;
  }
  const issuerLabel = cleanProse(bestOffer.issuer || 'bank card');
  return `${rateText} via ${issuerLabel} · ${distText}`;
}

export function buildHomeFeed(rawCatalog, options = {}) {
  const {
    savedCardIds = [],
    center = karachiCenter,
    date = today(),
    category = 'all',
    term = '',
    sort = 'recommended',
    limit = 40,
    onlySavedCards = false,
  } = options;

  const catalog = unpackMapCatalog(rawCatalog) ?? { cards: [], places: [] };
  const cards = Array.isArray(catalog.cards) ? catalog.cards : [];
  const places = Array.isArray(catalog.places) ? catalog.places : [];

  const cardNameById = new Map();
  for (const card of cards) {
    if (card?.id) {
      cardNameById.set(card.id, `${card.bank ?? ''} ${card.name ?? ''}`.trim());
    }
  }

  const normalizedSavedIds = [...new Set((savedCardIds ?? []).filter((id) => typeof id === 'string' && id.trim()))];
  const savedCardSet = new Set(normalizedSavedIds);
  const searchTerms = placeNameKey(String(term ?? '')).split(' ').filter(Boolean);
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 40;

  let totalPlacesWithOffers = 0;
  let matchedPlacesCount = 0;
  const entries = [];

  for (const place of places) {
    if (!place) continue;
    if (category !== 'all' && place.category !== category) continue;

    const activeOffers = matchingOffers(place, [], date);
    if (!activeOffers.length) continue;

    if (searchTerms.length) {
      const haystack = buildSearchText(place, activeOffers, cardNameById);
      if (!searchTerms.every((word) => haystack.includes(word))) continue;
    }

    totalPlacesWithOffers += 1;

    const savedMatches = savedCardSet.size
      ? activeOffers.filter((offer) => (offer.cardIds ?? []).some((id) => savedCardSet.has(id)))
      : [];
    const matchesUserCard = savedMatches.length > 0;
    if (matchesUserCard) matchedPlacesCount += 1;

    if (onlySavedCards && savedCardSet.size > 0 && !matchesUserCard) continue;

    const hasCoords = Number.isFinite(place.lat) && Number.isFinite(place.lon);
    const distance = hasCoords ? distanceKm(center, place) : 999;
    const candidateOffers = matchesUserCard ? savedMatches : activeOffers;
    const bestOffer = pickBestOffer(candidateOffers);

    const matchedCardIds = [];
    const matchedCardIdSet = new Set();
    if (matchesUserCard) {
      for (const offer of savedMatches) {
        for (const id of offer.cardIds ?? []) {
          if (savedCardSet.has(id) && !matchedCardIdSet.has(id)) {
            matchedCardIdSet.add(id);
            matchedCardIds.push(id);
          }
        }
      }
    }
    const matchedCardNames = matchedCardIds
      .map((id) => cardNameById.get(id))
      .filter(Boolean);

    const baseCardBonus = matchesUserCard ? 1000 : 0;
    const discountScore = (bestOffer.rate || 15) * 4 + Math.min((bestOffer.cap || 0) / 500, 16);
    const proximityScore = 180 / (1 + distance * 0.45);
    const tieBreakScore = (Number(place.rating) || 0) * 8 + (bestOffer.branchConfirmed ? 12 : 0);
    const score = Number((baseCardBonus + discountScore + proximityScore + tieBreakScore).toFixed(2));

    const reason = buildReason({
      bestOffer,
      matchesUserCard,
      savedCardSet,
      cardNameById,
      distance,
    });

    entries.push({
      place,
      distance,
      bestOffer,
      offers: candidateOffers,
      allOffersCount: activeOffers.length,
      matchesUserCard,
      matchedCardIds,
      matchedCardNames,
      score,
      reason,
    });
  }

  entries.sort((a, b) => {
    if (sort === 'nearest') {
      return (
        a.distance - b.distance ||
        Number(b.matchesUserCard) - Number(a.matchesUserCard) ||
        (b.bestOffer.rate || 0) - (a.bestOffer.rate || 0) ||
        a.place.name.localeCompare(b.place.name)
      );
    }
    if (sort === 'discount') {
      return (
        (b.bestOffer.rate || 0) - (a.bestOffer.rate || 0) ||
        Number(b.matchesUserCard) - Number(a.matchesUserCard) ||
        a.distance - b.distance ||
        a.place.name.localeCompare(b.place.name)
      );
    }
    return (
      b.score - a.score ||
      a.distance - b.distance ||
      a.place.name.localeCompare(b.place.name)
    );
  });

  const topDiscount = entries.reduce((max, item) => Math.max(max, Number(item.bestOffer?.rate) || 0), 0);

  return {
    items: entries.slice(0, safeLimit),
    total: entries.length,
    stats: {
      totalPlacesWithOffers,
      matchedPlacesCount,
      savedCardCount: normalizedSavedIds.length,
      topDiscount,
    },
  };
}
