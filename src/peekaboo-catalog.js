import peekaboo from '../data/karachi/peekaboo-catalog.json' with { type: 'json' };

export const CARD_ID_ALIASES = new Map([
  ['pkb-1950', 'allied-visa-infinite'],
  ['pkb-1600', 'allied-visa-premium'],
  ['pkb-636', 'askari-world-credit'],
  ['pkb-1928', 'askari-signature-debit'],
  ['pkb-1728', 'bahl-visa-platinum'],
  ['pkb-1889', 'bahl-visa-signature'],
  ['pkb-1886', 'bankislami-classic'],
  ['pkb-1887', 'bankislami-titanium'],
  ['pkb-1888', 'bankislami-paypak'],
  ['pkb-817', 'habibmetro-platinum'],
  ['pkb-1959', 'habibmetro-signature-business'],
  ['pkb-1820', 'js-world-debit'],
  ['pkb-1586', 'js-visa-signature-credit'],
  ['pkb-1740', 'meezan-mastercard-world'],
  ['pkb-1849', 'meezan-visa-infinite'],
  ['pkb-867', 'meezan-visa-platinum'],
  ['pkb-1011', 'ubl-mastercard-signature'],
  ['pkb-1873', 'ubl-infinite'],
]);

const remapCardId = (id) => CARD_ID_ALIASES.get(id) ?? id;

export function loadPeekabooCatalog() {
  const mappedOffers = new Map();
  for (const [id, { source, sourceLabel, ...offer }] of Object.entries(peekaboo.offers)) {
    mappedOffers.set(id, {
      ...offer,
      cardIds: [...new Set(offer.cardIds.map(remapCardId))],
    });
  }

  const cards = peekaboo.cards.filter((card) => !CARD_ID_ALIASES.has(card.id));
  const places = peekaboo.places.map(({ offerIds = [], locationSource, ...place }) => ({
    ...place,
    offers: offerIds.map((id) => mappedOffers.get(id)).filter(Boolean),
  }));

  return { cards, places };
}
