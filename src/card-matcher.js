const BANK_ALIASES = [
  { key: 'hbl islamic', family: 'hbl', aliases: ['hbl islamic', 'habib bank islamic'] },
  { key: 'hbl', family: 'hbl', aliases: ['hbl', 'habib bank', 'habib bank limited'] },
  { key: 'mcb islamic', family: 'mcb', aliases: ['mcb islamic'] },
  { key: 'mcb', family: 'mcb', aliases: ['mcb', 'mcb bank', 'mcb bank limited', 'muslim commercial bank'] },
  { key: 'bank al habib', family: 'bank al habib', aliases: ['bahl', 'bank al habib', 'bank alhabib', 'al habib'] },
  { key: 'habibmetro', family: 'habibmetro', aliases: ['habibmetro', 'habib metro', 'habib metropolitan', 'habib metropolitan bank', 'hmb'] },
  { key: 'meezan', family: 'meezan', aliases: ['meezan', 'meezan bank'] },
  { key: 'askari', family: 'askari', aliases: ['askari', 'askari bank', 'akbl'] },
  { key: 'bankislami', family: 'bankislami', aliases: ['bankislami', 'bank islami'] },
  { key: 'allied', family: 'allied', aliases: ['allied', 'allied bank', 'abl'] },
  { key: 'ubl', family: 'ubl', aliases: ['ubl', 'united bank', 'united bank limited', 'ubl ameen'] },
  { key: 'bank alfalah', family: 'bank alfalah', aliases: ['alfalah', 'bank alfalah', 'bafl'] },
  { key: 'faysal', family: 'faysal', aliases: ['faysal', 'faysal bank', 'fbl'] },
  { key: 'js bank', family: 'js bank', aliases: ['js', 'js bank'] },
  { key: 'soneri', family: 'soneri', aliases: ['soneri', 'soneri bank'] },
  { key: 'standard chartered', family: 'standard chartered', aliases: ['scb', 'standard chartered', 'standard chartered pakistan'] },
  { key: 'silkbank', family: 'silkbank', aliases: ['silkbank', 'silk bank'] },
  { key: 'nbp', family: 'nbp', aliases: ['nbp', 'national bank', 'national bank of pakistan'] },
  { key: 'summit', family: 'summit', aliases: ['summit', 'summit bank'] },
  { key: 'sadapay', family: 'sadapay', aliases: ['sadapay', 'sada pay'] },
  { key: 'nayapay', family: 'nayapay', aliases: ['nayapay', 'naya pay'] },
  { key: 'easypaisa', family: 'easypaisa', aliases: ['easypaisa', 'easy paisa'] },
  { key: 'jazzcash', family: 'jazzcash', aliases: ['jazzcash', 'jazz cash'] },
  { key: 'dubai islamic', family: 'dubai islamic', aliases: ['dubai islamic', 'dib', 'dubai islamic bank'] },
  { key: 'bank of punjab', family: 'bank of punjab', aliases: ['bop', 'bank of punjab'] },
  { key: 'al baraka', family: 'al baraka', aliases: ['al baraka', 'albaraka', 'al baraka bank'] },
  { key: 'sindh bank', family: 'sindh bank', aliases: ['sindh bank', 'sindh'] },
  { key: 'onic', family: 'onic', aliases: ['onic'] },
  { key: 'paypak', family: 'paypak', aliases: ['paypak'] },
];

const TIER_TOKENS = new Set([
  'infinite',
  'world',
  'signature',
  'platinum',
  'titanium',
  'gold',
  'classic',
  'silver',
  'metal',
  'business',
  'premium',
  'select',
  'elite',
  'black',
  'sapphire',
  'standard',
  'basic',
]);

const NETWORK_TOKENS = new Set(['visa', 'mastercard', 'unionpay', 'paypak', 'amex']);
const CARD_TYPE_TOKENS = new Set(['debit', 'credit', 'prepaid', 'charge']);
const STOP_WORDS = new Set(['card', 'bank', 'limited', 'the', 'and', 'co', 'badge', 'cobadged', 'plus']);

export function normalizeCardText(text) {
  return String(text ?? '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\bpay\s+pak\b/g, 'paypak')
    .replace(/\bunion\s+pay\b/g, 'unionpay')
    .replace(/\bmaster\s+card\b/g, 'mastercard')
    .replace(/\bamerican\s+express\b/g, 'amex')
    .replace(/\bupi\b/g, 'unionpay')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(text) {
  const normalized = normalizeCardText(text);
  return normalized ? normalized.split(' ') : [];
}

function resolveBankInfo(text) {
  const normalized = normalizeCardText(text);
  if (!normalized) return null;
  const padded = ` ${normalized} `;

  let bestMatch = null;
  let bestLen = 0;
  for (const entry of BANK_ALIASES) {
    for (const alias of entry.aliases) {
      if (padded.includes(` ${alias} `) && alias.length > bestLen) {
        bestMatch = { key: entry.key, family: entry.family };
        bestLen = alias.length;
      }
    }
  }
  return bestMatch;
}

function splitFeatureSets(tokens) {
  const tiers = new Set();
  const networks = new Set();
  const types = new Set();
  const product = new Set();

  for (const token of tokens) {
    if (TIER_TOKENS.has(token)) tiers.add(token);
    else if (NETWORK_TOKENS.has(token)) networks.add(token);
    else if (CARD_TYPE_TOKENS.has(token)) types.add(token);
    else if (!STOP_WORDS.has(token)) product.add(token);
  }
  return { tiers, networks, types, product };
}

function setsOverlapCount(a, b) {
  let count = 0;
  for (const item of a) {
    if (b.has(item)) count += 1;
  }
  return count;
}

function hasDisjointConflict(a, b) {
  if (!a.size || !b.size) return false;
  return setsOverlapCount(a, b) === 0;
}

function scoreCardCandidate(detection, card, bankCardCounts) {
  const detBankText = [detection.bank, detection.rawLabel, detection.productName].filter(Boolean).join(' ');
  const detBank = resolveBankInfo(detection.bank) ?? resolveBankInfo(detBankText);
  const cardBank = resolveBankInfo(card.bank) ?? {
    key: normalizeCardText(card.bank),
    family: normalizeCardText(card.bank),
  };

  if (!detBank) return 0;

  let score = 0;
  if (detBank.key === cardBank.key) {
    score += 60;
  } else if (detBank.family && detBank.family === cardBank.family) {
    score += 42;
  } else {
    return 0;
  }

  const detText = [
    detection.productName,
    detection.network,
    detection.tier,
    detection.cardType,
    detection.rawLabel,
  ]
    .filter(Boolean)
    .join(' ');

  const detTokens = tokenize(detText);
  const cardTokens = tokenize(`${card.bank ?? ''} ${card.name ?? ''}`);

  const detFeatures = splitFeatureSets(detTokens);
  const cardFeatures = splitFeatureSets(cardTokens);

  const tierMatches = setsOverlapCount(detFeatures.tiers, cardFeatures.tiers);
  const networkMatches = setsOverlapCount(detFeatures.networks, cardFeatures.networks);
  const typeMatches = setsOverlapCount(detFeatures.types, cardFeatures.types);

  const bankAliases = new Set(
    (BANK_ALIASES.find((b) => b.key === cardBank.key)?.aliases ?? []).flatMap((a) => a.split(' ')),
  );
  const detProductSpecific = new Set([...detFeatures.product].filter((t) => !bankAliases.has(t)));
  const cardProductSpecific = new Set([...cardFeatures.product].filter((t) => !bankAliases.has(t)));
  const productMatches = setsOverlapCount(detProductSpecific, cardProductSpecific);

  score += tierMatches * 22;
  score += networkMatches * 14;
  score += typeMatches * 10;
  score += productMatches * 8;

  if (hasDisjointConflict(detFeatures.tiers, cardFeatures.tiers)) score -= 16;
  if (hasDisjointConflict(detFeatures.networks, cardFeatures.networks)) score -= 10;
  if (hasDisjointConflict(detFeatures.types, cardFeatures.types)) score -= 8;

  const detNormProduct = normalizeCardText(detection.productName || detection.rawLabel)
    .replace(/\bcard\b/g, '')
    .trim();
  const cardNormProduct = normalizeCardText(card.name)
    .replace(/\bcard\b/g, '')
    .trim();
  if (detNormProduct && cardNormProduct && (detNormProduct === cardNormProduct || cardNormProduct.includes(detNormProduct))) {
    score += 18;
  }

  const totalFeatureMatches = tierMatches + networkMatches + typeMatches + productMatches;
  if (totalFeatureMatches === 0 && (bankCardCounts.get(cardBank.key) ?? 0) > 1) {
    return 0;
  }

  return score;
}

export function matchDetectedCards(detections = [], catalogCards = []) {
  if (!Array.isArray(detections) || !Array.isArray(catalogCards)) {
    return { matched: [], unmatched: [] };
  }

  const bankCardCounts = new Map();
  for (const card of catalogCards) {
    if (!card?.id) continue;
    const info = resolveBankInfo(card.bank) ?? { key: normalizeCardText(card.bank) };
    bankCardCounts.set(info.key, (bankCardCounts.get(info.key) ?? 0) + 1);
  }

  const bestByCardId = new Map();
  const unmatched = [];

  for (const item of detections) {
    if (!item || typeof item !== 'object') continue;
    const confidence = Number.isFinite(Number(item.confidence))
      ? Math.max(0, Math.min(1, Number(item.confidence)))
      : 0.75;
    const rawLabel = String(
      item.rawLabel || [item.bank, item.productName, item.tier, item.network, item.cardType].filter(Boolean).join(' '),
    ).trim();

    if (!rawLabel && !item.bank && !item.productName) continue;

    let bestCard = null;
    let bestScore = 0;

    for (const card of catalogCards) {
      if (!card?.id) continue;
      const score = scoreCardCandidate(item, card, bankCardCounts);
      if (score > bestScore) {
        bestScore = score;
        bestCard = card;
      }
    }

    if (bestCard && bestScore >= 60) {
      const existing = bestByCardId.get(bestCard.id);
      if (
        !existing ||
        confidence > existing.confidence ||
        (confidence === existing.confidence && bestScore > existing.score)
      ) {
        bestByCardId.set(bestCard.id, {
          cardId: bestCard.id,
          bank: bestCard.bank,
          name: bestCard.name,
          rawLabel,
          confidence,
          score: bestScore,
        });
      }
    } else {
      unmatched.push({
        rawLabel,
        bank: String(item.bank ?? '').trim(),
        productName: String(item.productName ?? '').trim(),
        confidence,
      });
    }
  }

  const matched = [...bestByCardId.values()].sort(
    (a, b) => b.confidence - a.confidence || b.score - a.score || a.bank.localeCompare(b.bank),
  );

  return { matched, unmatched };
}
