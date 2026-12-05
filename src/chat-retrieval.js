import { assembleMapCatalog } from './map-catalog.js';
import { buildHomeFeed } from './home-feed.js';
import { karachiCenter, matchingOffers, placeNameKey } from './karachi-map.js';
import { today } from './display.js';

const CATALOG_SYMBOL = Symbol.for('smart-dining.cachedMapCatalog');

export function getCachedCatalog() {
  if (!globalThis[CATALOG_SYMBOL]) {
    globalThis[CATALOG_SYMBOL] = assembleMapCatalog();
  }
  return globalThis[CATALOG_SYMBOL];
}

const CUISINE_GROUPS = [
  {
    label: 'cafe',
    category: 'cafe',
    triggers: ['cafe', 'coffee', 'espresso', 'latte', 'cappuccino', 'chai', 'tea', 'bakery', 'croissant'],
    matchers: ['coffee', 'cafe', 'tea', 'donuts', 'bakery'],
  },
  {
    label: 'fast food',
    category: 'fast_food',
    triggers: ['fast food', 'burger', 'burgers', 'pizza', 'fries', 'fried chicken', 'broast', 'shawarma', 'sandwich'],
    matchers: ['fast food', 'burgers', 'pizza', 'fries', 'chicken', 'sandwich'],
  },
  {
    label: 'bbq & pakistani',
    category: null,
    triggers: ['bbq', 'barbecue', 'karahi', 'desi', 'biryani', 'nihari', 'tikka', 'kebab', 'kabab', 'pakistani', 'haleem', 'pulao', 'roll'],
    matchers: ['bbq', 'pakistani', 'karahi', 'biryani', 'nihari', 'kabab', 'kebab'],
  },
  {
    label: 'asian & chinese',
    category: null,
    triggers: ['chinese', 'asian', 'pan asian', 'thai', 'sushi', 'japanese', 'ramen', 'noodles', 'dumpling', 'dim sum'],
    matchers: ['chinese', 'asian', 'thai', 'sushi', 'japanese', 'noodles'],
  },
  {
    label: 'italian',
    category: null,
    triggers: ['italian', 'pasta', 'lasagna', 'risotto', 'wood fired'],
    matchers: ['italian', 'pasta', 'pizza'],
  },
  {
    label: 'steak & grill',
    category: null,
    triggers: ['steak', 'steaks', 'steakhouse', 'grill', 'wagyu'],
    matchers: ['steak', 'steaks', 'grill'],
  },
  {
    label: 'seafood',
    category: null,
    triggers: ['seafood', 'fish', 'prawn', 'prawns', 'crab', 'lobster'],
    matchers: ['seafood', 'fish'],
  },
  {
    label: 'dessert & bakery',
    category: null,
    triggers: ['dessert', 'desserts', 'ice cream', 'gelato', 'cake', 'cakes', 'donut', 'donuts', 'waffle', 'sweets', 'mithai', 'shakes'],
    matchers: ['dessert', 'ice cream', 'bakery', 'cakes', 'donuts', 'sweets', 'shakes'],
  },
  {
    label: 'buffet & brunch',
    category: null,
    triggers: ['buffet', 'hi tea', 'hitea', 'brunch', 'breakfast'],
    matchers: ['buffet', 'breakfast', 'brunch'],
  },
];

const AREA_ALIASES = [
  ['dha', ['dha', 'defence']],
  ['clifton', ['clifton']],
  ['gulshan', ['gulshan', 'gulshan e iqbal']],
  ['gulistan e johar', ['johar', 'gulistan e johar']],
  ['north nazimabad', ['north nazimabad']],
  ['nazimabad', ['nazimabad']],
  ['bahadurabad', ['bahadurabad']],
  ['tariq road', ['tariq road', 'tariq rd']],
  ['smchs', ['smchs', 'sindhi muslim']],
  ['tipu sultan', ['tipu sultan', 'tipu sultan rd']],
  ['shahrah e faisal', ['shahrah e faisal', 'sharea faisal']],
  ['zamzama', ['zamzama']],
  ['bukhari', ['bukhari', 'khayaban e bukhari']],
  ['shahbaz', ['shahbaz', 'khayaban e shahbaz']],
  ['seher', ['seher', 'khayaban e seher']],
  ['badar', ['badar', 'badar commercial']],
  ['saddar', ['saddar']],
  ['boat basin', ['boat basin']],
  ['port grand', ['port grand']],
  ['dolmen', ['dolmen', 'dolmen mall']],
  ['luckyone', ['lucky one', 'luckyone']],
  ['ocean mall', ['ocean mall']],
  ['bahria town', ['bahria', 'bahria town']],
  ['malir', ['malir', 'malir cantt']],
  ['korangi', ['korangi']],
  ['pechs', ['pechs']],
  ['fb area', ['fb area', 'federal b area']],
  ['sharfabad', ['sharfabad']],
  ['maymar', ['maymar', 'gulshan e maymar']],
  ['lalazar', ['lalazar']],
  ['ii chundrigar', ['chundrigar', 'i i chundrigar']],
];

const BANK_QUERY_ALIASES = [
  ['Meezan', 'Meezan Bank', ['meezan']],
  ['HBL', 'HBL', ['hbl', 'habib bank']],
  ['UBL', 'UBL', ['ubl', 'united bank']],
  ['Askari', 'Askari Bank', ['askari']],
  ['HabibMetro', 'HabibMetro Bank', ['habibmetro', 'habib metro', 'habib metropolitan']],
  ['Bank AL Habib', 'Bank AL Habib', ['bank al habib', 'al habib', 'bahl']],
  ['BankIslami', 'BankIslami', ['bankislami', 'bank islami']],
  ['Allied Bank', 'Allied Bank', ['allied', 'abl']],
  ['Bank Alfalah', 'Bank Alfalah', ['alfalah', 'bank alfalah']],
  ['Faysal Bank', 'Faysal Bank', ['faysal']],
  ['JS Bank', 'JS Bank', ['js bank']],
  ['Soneri Bank', 'Soneri Bank', ['soneri']],
  ['MCB', 'MCB Bank', ['mcb']],
  ['Standard Chartered', 'Standard Chartered', ['standard chartered', 'scb']],
  ['NBP', 'NBP', ['nbp', 'national bank']],
  ['Bank of Punjab', 'Bank of Punjab', ['bank of punjab', 'bop']],
  ['Al Baraka', 'Al Baraka Bank', ['al baraka', 'albaraka']],
  ['Sindh Bank', 'Sindh Bank', ['sindh bank']],
  ['Easypaisa', 'Easypaisa', ['easypaisa']],
];

const QUERY_STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'for', 'in', 'at', 'on', 'to', 'of', 'with', 'my', 'me', 'i', 'we',
  'is', 'are', 'do', 'does', 'can', 'any', 'what', 'which', 'where', 'best', 'good', 'top', 'great',
  'find', 'show', 'give', 'tell', 'recommend', 'suggest', 'looking', 'want', 'need', 'eat', 'dining',
  'dinner', 'lunch', 'food', 'place', 'places', 'restaurant', 'restaurants', 'spot', 'spots', 'deal',
  'deals', 'offer', 'offers', 'discount', 'discounts', 'off', 'card', 'cards', 'bank', 'karachi',
  'near', 'nearby', 'closest', 'nearest', 'around', 'here', 'close', 'by', 'under', 'over', 'above',
  'least', 'minimum', 'max', 'percent', 'tonight', 'today', 'tomorrow', 'this', 'weekend',
]);

function detectHints(query, catalog) {
  const raw = String(query ?? '');
  const norm = placeNameKey(raw);
  const padded = ` ${norm} `;

  const areaHints = [];
  const areaMatchers = [];
  for (const [canonical, aliases] of AREA_ALIASES) {
    if (aliases.some((alias) => padded.includes(` ${alias} `))) {
      areaHints.push(canonical);
      areaMatchers.push(...aliases);
    }
  }

  if (!areaHints.length && Array.isArray(catalog?.places)) {
    const knownAreas = new Set();
    for (const place of catalog.places) {
      if (place?.area) knownAreas.add(place.area);
    }
    const sortedAreas = [...knownAreas].sort((a, b) => b.length - a.length);
    for (const area of sortedAreas) {
      const areaKey = placeNameKey(area);
      if (areaKey.length >= 4 && padded.includes(` ${areaKey} `)) {
        areaHints.push(area);
        areaMatchers.push(areaKey);
        break;
      }
    }
  }

  const cuisineHints = [];
  const cuisineMatchers = [];
  let categoryHint = null;
  for (const group of CUISINE_GROUPS) {
    if (group.triggers.some((t) => padded.includes(` ${t} `))) {
      cuisineHints.push(group.label);
      cuisineMatchers.push(...group.matchers);
      if (group.category && !categoryHint) categoryHint = group.category;
    }
  }

  const pctMatch = raw.match(/(\d{1,2})\s*%/);
  const minDiscount = pctMatch ? Number(pctMatch[1]) : null;

  const mentionedBanks = [];
  const mentionedBankNorms = [];
  for (const [, bankName, aliases] of BANK_QUERY_ALIASES) {
    if (aliases.some((alias) => padded.includes(` ${alias} `))) {
      mentionedBanks.push(bankName);
      mentionedBankNorms.push(...aliases, placeNameKey(bankName));
    }
  }

  const mentionedCardIds = [];
  if (Array.isArray(catalog?.cards)) {
    for (const card of catalog.cards) {
      const fullKey = placeNameKey(`${card.bank} ${card.name}`);
      const nameKey = placeNameKey(card.name);
      if (fullKey && padded.includes(` ${fullKey} `)) {
        mentionedCardIds.push(card.id);
      } else if (mentionedBanks.some((b) => placeNameKey(card.bank).includes(placeNameKey(b))) && nameKey) {
        const tierWord = nameKey.split(' ').find((w) =>
          ['infinite', 'world', 'signature', 'platinum', 'titanium', 'gold', 'classic', 'paypak', 'premium'].includes(w),
        );
        if (tierWord && padded.includes(` ${tierWord} `)) {
          mentionedCardIds.push(card.id);
        }
      }
    }
  }

  const proximityIntent = /\b(near me|nearby|closest|nearest|around here|close by|walking distance)\b/i.test(raw);

  const hintWords = new Set(
    [...areaMatchers, ...cuisineMatchers, ...mentionedBankNorms]
      .flatMap((s) => placeNameKey(s).split(' '))
      .filter(Boolean),
  );

  const keywordTerms = norm
    .split(' ')
    .filter((word) => word.length >= 2 && !/^\d+$/.test(word) && !QUERY_STOP_WORDS.has(word) && !hintWords.has(word));

  return {
    areaHints: [...new Set(areaHints)],
    areaMatchers: [...new Set(areaMatchers)],
    cuisineHints: [...new Set(cuisineHints)],
    cuisineMatchers: [...new Set(cuisineMatchers)],
    categoryHint,
    minDiscount,
    mentionedBanks: [...new Set(mentionedBanks)],
    mentionedCardIds: [...new Set(mentionedCardIds)],
    proximityIntent,
    keywordTerms,
  };
}

function formatRecommendation(item, displayOffer) {
  const { place, distance, matchedCardNames, matchesUserCard } = item;
  const offer = displayOffer ?? item.bestOffer;
  return {
    id: place.id,
    name: place.name,
    area: place.area || '',
    address: place.address || '',
    category: place.category || 'restaurant',
    cuisine: place.cuisine || '',
    rating: place.rating ?? null,
    lat: place.lat,
    lon: place.lon,
    distance: Number(distance.toFixed(2)),
    bestDiscount: offer?.rate ?? null,
    bestOfferIssuer: offer?.issuer || '',
    bestOfferCap: offer?.cap ?? null,
    bestOfferDays: offer?.days || '',
    bestOfferTerms: offer?.terms || '',
    bestOfferCardIds: offer?.cardIds ?? [],
    matchedCardNames,
    matchesUserCard,
    source: offer?.source || place.locationSource || '',
  };
}

function buildContextText(recommendations, appliedHints, savedCardIds) {
  const hintParts = [];
  if (appliedHints.areaHints.length) hintParts.push(`area: ${appliedHints.areaHints.join(', ')}`);
  if (appliedHints.cuisineHints.length) hintParts.push(`cuisine: ${appliedHints.cuisineHints.join(', ')}`);
  if (appliedHints.minDiscount) hintParts.push(`minimum discount: ${appliedHints.minDiscount}%`);
  if (appliedHints.mentionedBanks.length) hintParts.push(`requested bank: ${appliedHints.mentionedBanks.join(', ')}`);
  if (appliedHints.proximityIntent) hintParts.push('sort priority: nearest');
  if (savedCardIds.length) hintParts.push(`user saved cards: ${savedCardIds.length}`);

  const header = hintParts.length
    ? `Verified Karachi dining matches (${hintParts.join(' | ')}):`
    : 'Verified Karachi dining matches:';

  if (!recommendations.length) {
    return `${header}\nNo active Karachi dining offers matched those filters.`;
  }

  const lines = recommendations.map((rec, index) => {
    const discountStr = rec.bestDiscount ? `${rec.bestDiscount}% off` : 'Special offer';
    const capStr = rec.bestOfferCap ? `, cap Rs. ${rec.bestOfferCap}` : '';
    const daysStr = rec.bestOfferDays ? `, valid ${rec.bestOfferDays}` : '';
    const cardMatchStr = rec.matchesUserCard
      ? ` [Matches your card: ${rec.matchedCardNames.join(', ')}]`
      : rec.bestOfferIssuer
        ? ` [Via ${rec.bestOfferIssuer}]`
        : '';
    const cuisineStr = rec.cuisine ? ` · ${rec.cuisine}` : '';
    const areaStr = rec.area || rec.address || 'Karachi';
    const termsStr = rec.bestOfferTerms ? ` · Terms: ${rec.bestOfferTerms.replace(/\s+/g, ' ').slice(0, 140)}` : '';
    return `${index + 1}. ${rec.name} (${areaStr}${cuisineStr}, ${rec.distance} km) — ${discountStr}${capStr}${daysStr}${cardMatchStr}${termsStr}`;
  });

  return `${header}\n${lines.join('\n')}`;
}

export function retrieveChatContext(
  catalog,
  { query = '', savedCardIds = [], center = karachiCenter, date = today(), limit = 6 } = {},
) {
  const safeCatalog = catalog ?? { cards: [], places: [] };
  const safeSavedIds = [...new Set((savedCardIds ?? []).filter((id) => typeof id === 'string' && id.trim()))];
  const hints = detectHints(query, safeCatalog);

  const feed = buildHomeFeed(safeCatalog, {
    savedCardIds: safeSavedIds,
    center,
    date,
    category: 'all',
    term: '',
    sort: hints.proximityIntent ? 'nearest' : 'recommended',
    limit: 5000,
  });

  const scored = feed.items.map((item) => {
    const { place, distance } = item;
    const placeAreaText = placeNameKey([place.area, place.address, place.name].filter(Boolean).join(' '));
    const placeCuisineText = placeNameKey([place.cuisine, place.name, place.category].filter(Boolean).join(' '));
    const placeNameNorm = placeNameKey(place.name);
    const activeOffers = matchingOffers(place, [], date);

    let displayOffer = item.bestOffer;
    let queryScore = item.score;
    let hintMatches = 0;

    if (hints.proximityIntent) {
      queryScore += 240 / (1 + distance * 0.35);
    }

    if (hints.areaMatchers.length) {
      const areaMatched = hints.areaMatchers.some((m) => placeAreaText.includes(m));
      if (areaMatched) {
        queryScore += 1200;
        hintMatches += 1;
      } else {
        queryScore -= 300;
      }
    }

    if (hints.cuisineMatchers.length) {
      const cuisineMatched = hints.cuisineMatchers.some((m) => placeCuisineText.includes(m));
      if (cuisineMatched) {
        queryScore += 900;
        hintMatches += 1;
      } else if (hints.categoryHint && place.category === hints.categoryHint) {
        queryScore += 450;
        hintMatches += 1;
      } else {
        queryScore -= 250;
      }
    }

    if (hints.mentionedBanks.length || hints.mentionedCardIds.length) {
      const bankOffers = activeOffers.filter((offer) => {
        if (hints.mentionedCardIds.some((id) => (offer.cardIds ?? []).includes(id))) return true;
        const issuerNorm = placeNameKey(offer.issuer || '');
        return hints.mentionedBanks.some((b) => issuerNorm.includes(placeNameKey(b)));
      });
      if (bankOffers.length) {
        queryScore += 750;
        hintMatches += 1;
        bankOffers.sort((a, b) => (Number(b.rate) || 0) - (Number(a.rate) || 0) || (Number(b.cap) || 0) - (Number(a.cap) || 0));
        if (!item.matchesUserCard) {
          displayOffer = bankOffers[0];
        }
      } else {
        queryScore -= 250;
      }
    }

    if (hints.minDiscount) {
      if ((Number(displayOffer?.rate) || 0) >= hints.minDiscount) {
        queryScore += 350;
        hintMatches += 1;
      } else {
        queryScore -= 700;
      }
    }

    if (hints.keywordTerms.length) {
      const fullSearch = placeNameKey(
        [
          place.name,
          place.area,
          place.address,
          place.cuisine,
          ...activeOffers.map((o) => o.issuer),
        ]
          .filter(Boolean)
          .join(' '),
      );
      let termHits = 0;
      for (const word of hints.keywordTerms) {
        if (placeNameNorm.includes(word)) {
          queryScore += 950;
          termHits += 1;
        } else if (fullSearch.includes(word)) {
          queryScore += 450;
          termHits += 1;
        }
      }
      if (termHits > 0) hintMatches += 1;
    }

    return {
      item,
      displayOffer,
      queryScore,
      hintMatches,
    };
  });

  scored.sort((a, b) =>
    b.queryScore - a.queryScore ||
    a.item.distance - b.item.distance ||
    a.item.place.name.localeCompare(b.item.place.name),
  );

  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 6;
  const recommendations = scored
    .slice(0, safeLimit)
    .map(({ item, displayOffer }) => formatRecommendation(item, displayOffer));

  const appliedHints = {
    areas: hints.areaHints,
    cuisines: hints.cuisineHints,
    minDiscount: hints.minDiscount,
    banks: hints.mentionedBanks,
    cardIds: hints.mentionedCardIds,
    proximityIntent: hints.proximityIntent,
    keywords: hints.keywordTerms,
    areaHints: hints.areaHints,
    cuisineHints: hints.cuisineHints,
    mentionedBanks: hints.mentionedBanks,
  };

  return {
    recommendations,
    contextText: buildContextText(recommendations, appliedHints, safeSavedIds),
    appliedHints: {
      areas: hints.areaHints,
      cuisines: hints.cuisineHints,
      minDiscount: hints.minDiscount,
      banks: hints.mentionedBanks,
      cardIds: hints.mentionedCardIds,
      proximityIntent: hints.proximityIntent,
      keywords: hints.keywordTerms,
    },
  };
}
