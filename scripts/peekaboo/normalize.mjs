import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { inBounds, karachiBounds } from '../../src/karachi-map.js';
import { validDay } from '../../src/display.js';

const BANK_ALIASES = new Map([
  ['Askari Bank Limited', 'Askari Bank'],
  ['Faysal Bank Limited', 'Faysal Bank'],
  ['Habib Bank Limited', 'HBL'],
  ['HBL Islamic Bank Limited', 'HBL Islamic'],
  ['Habib Metro Bank', 'HabibMetro Bank'],
  ['MCB Bank Limited', 'MCB Bank'],
  ['MCB Islamic Bank Ltd', 'MCB Islamic'],
  ['Mobilink Microfinance Bank Limited', 'JazzCash'],
  ['National Bank of Pakistan', 'NBP'],
  ['Sindh Bank Limited', 'Sindh Bank'],
  ['Soneri Bank Limited', 'Soneri Bank'],
  ['Standard Chartered Bank', 'Standard Chartered'],
  ['United Bank Limited (UBL)', 'UBL'],
]);

const BOILERPLATE_PATTERNS = [
  /\bsubject to (?:the )?applicable terms/i,
  /\bdiscount(?:s)? (?:are|is) not valid in conjunction/i,
  /\breserves the right to/i,
  /\bnot be liable for any/i,
  /\bdoes not guarantee the accuracy/i,
  /\bintroduction of fair usage/i,
  /\bto ensure fair and equitable/i,
  /\bto prevent misuse/i,
  /\bfair usage terms/i,
  /\bdiscretionary and the cardholders/i,
  /\bplease call helpline/i,
  /\bfor any further information/i,
  /\bfor the latest offers/i,
  /\bterms\s*&\s*conditions\s*apply/i,
  /\bnon-contractual disputes/i,
  /\bcardholders may be entitled/i,
  /\bno right to claim/i,
  /\bnot obligated/i,
  /\bpresent this deal/i,
  /\bpayment done via nfc/i,
  /\bpresence of a physical eligible/i,
  /\bnot valid on cash/i,
  /\bnot applicable in respect of cash/i,
  /\bdiscount offers are for\b/i,
  /\bdiscount is not valid on catering\b/i,
  /\bcannot be clubbed\b/i,
];

const CAFE_NAME_WORDS = /\b(coffee|cafe|café|espresso|latte|cappuccino|chai|tea\s*house|bubble\s*tea|boba|bakery|bakers|patisserie|dessert|gelato|ice\s*cream|donut|doughnut|cupcake|waffle|crepe|sweets|mithai|juice|smoothie|shake|roastery)\b/i;
const RESTAURANT_TAGS = /\b(BBQ|Pakistani|Chinese|Thai|Japanese|Continental|Seafood|Steaks|Italian|Afghani|Buffet|Mughlai)\b/i;
const CAFE_TAGS = /\b(Coffee|Tea|Dessert|Ice Cream|Bakery|Cakes|Shakes)\b/i;
const FAST_FOOD_TAGS = /\b(Fast Food|Burgers|Pizza|Fries|Sandwiches)\b/i;
const FAST_FOOD_WORDS = /\b(fast\s*food|burger|pizza|fried\s*chicken|broast|shawarma|sandwich|fries|wings|taco|nugget|sub|kfc|mcdonald|hardee|subway|domino|papa\s*john|broadway|14th\s*street|california\s*pizza|kababjees\s*fried|optp|paratha\s*roll)\b/i;

const cleanIssuer = (name) => {
  const trimmed = (name || '').trim();
  return BANK_ALIASES.get(trimmed) ?? trimmed;
};

const isTestRecord = (text) => /\(test\)/i.test(text || '');

function cleanAddress(address) {
  if (!address) return '';
  return address
    .replace(/\s+/g, ' ')
    .replace(/,?\s*(?:karachi\s*[-–,]?\s*)?pakistan\.?$/i, '')
    .replace(/,?\s*karachi\.?$/i, '')
    .trim()
    .replace(/^,+|,+$/g, '')
    .trim();
}

function extractArea(branchName, address) {
  const cleanedBranch = (branchName || '')
    .replace(/\s*\(?\s*karachi\s+branch\s*\)?$/i, '')
    .replace(/\s+branch$/i, '')
    .trim();
  if (cleanedBranch && !/^karachi(?:\s+online)?$/i.test(cleanedBranch)) return cleanedBranch;
  const areas = [
    'DHA Phase 8', 'DHA Phase 7', 'DHA Phase 6', 'DHA Phase 5', 'DHA Phase 4', 'DHA Phase 2', 'DHA Phase 1',
    'DHA', 'Clifton', 'Gulshan-e-Iqbal', 'Gulistan-e-Jauhar', 'North Nazimabad', 'Nazimabad',
    'PECHS', 'SMCHS', 'Bahadurabad', 'Tariq Road', 'Shahrah-e-Faisal', 'Saddar', 'Boat Basin',
    'Burns Road', 'Federal B Area', 'FB Area', 'Malir', 'Korangi', 'Landhi', 'Garden', 'Bahria Town',
    'Shah Faisal', 'Karimabad', 'Liaquatabad', 'Dhoraji', 'Tipu Sultan', 'Shaheed-e-Millat',
  ];
  const hay = `${branchName} ${address}`;
  return areas.find((a) => hay.toLowerCase().includes(a.toLowerCase())) || '';
}

function classifyCategory(entity, branchName) {
  const tags = (entity.tags || []).join(' ');
  const name = `${entity.name} ${branchName || ''}`;
  if (CAFE_NAME_WORDS.test(entity.name) && !/\b(bbq|steak|biryani|nihari|karahi|burger|pizza)\b/i.test(entity.name)) {
    return 'cafe';
  }
  if (RESTAURANT_TAGS.test(tags)) return 'restaurant';
  if (FAST_FOOD_TAGS.test(tags) || FAST_FOOD_WORDS.test(name)) return 'fast_food';
  if (CAFE_TAGS.test(tags) || CAFE_NAME_WORDS.test(`${name} ${entity.keywords || ''}`)) return 'cafe';
  return 'restaurant';
}

function extractCuisine(entity) {
  const skip = new Set(['Dine-in', 'Order-Now', 'Dinner', 'Lunch', 'Breakfast', 'Ambience', 'Peekaboo-Exclusive', 'Ramadan Deals', 'Ramzan Deals']);
  const cuisines = (entity.tags || [])
    .filter((t) => !skip.has(t))
    .map((t) => t.toLowerCase())
    .slice(0, 4);
  return cuisines.length ? cuisines.join(';') : undefined;
}

function formatHours(branch) {
  const days = branch.everyDayTimings;
  if (days && typeof days === 'object') {
    const vals = [...new Set(Object.values(days).filter(Boolean))];
    if (vals.length === 1) return `Daily ${vals[0]}`;
    if (vals.length > 1 && days.Monday) return `Mon ${days.Monday} (varies by day)`;
  }
  return branch.timings || undefined;
}

export function extractCap(title, description) {
  const text = `${title}\n${description}`;
  const m = text.match(/(?:cap(?:ped)?(?:\s+(?:to|at|of))?|\bmax(?:imum)?(?:\s+(?:discount|cap))?(?:\s+(?:cap|limit|of|is|up\s*to))?)\s*(?:of\s*)?(?:rs\.?|pkr)\s*([\d,]+)/i)
    || text.match(/(?:rs\.?|pkr)\s*([\d,]+)\s*(?:\/-)?\s*(?:cap|maximum|per\s+transaction)/i);
  if (!m) return undefined;
  const val = Number(m[1].replaceAll(',', ''));
  return Number.isFinite(val) && val > 0 ? val : undefined;
}

export function extractDays(title, description) {
  const cleanTitle = (title || '').trim();
  if (/everyday|monday\s+to\s+sunday|mon\s*[-–to]+\s*sun|all\s+days/i.test(cleanTitle)) return undefined;
  const titleMatch = cleanTitle.match(/\bon\s+(?:every\s+)?((?:mon|tue|wed|thu|fri|sat|sun)[a-z]*(?:\s*(?:,|&|and|to|through|-|–)\s*(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*)*|weekends?|weekdays?)/i);
  if (titleMatch) return titleMatch[1].trim();
  const lines = (description || '').split(/\r?\n/);
  for (const line of lines.slice(0, 6)) {
    const trimmed = line.replace(/^[*•\-\s]+/, '').trim();
    if (/everyday|monday\s+to\s+sunday|all\s+days/i.test(trimmed)) continue;
    const m = trimmed.match(/(?:valid|applicable|available)?\s*(?:only\s+)?on\s+((?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?:\s*(?:,|&|and|to|through|-|–)\s*(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))*|weekends?|weekdays?)(?:\s+only)?/i);
    if (m) return m[1].trim();
  }
  return undefined;
}

export function summarizeTerms(title, description) {
  if (!description) return undefined;
  const titleLower = (title || '').toLowerCase();
  const kept = [];
  for (const rawLine of description.split(/\r?\n/)) {
    const line = rawLine.replace(/^[*•\-\s]+/, '').trim();
    if (!line || line.length > 140) continue;
    if (BOILERPLATE_PATTERNS.some((p) => p.test(line))) continue;
    if (/^(?:[a-z]\.|[0-9]+\.)\s+/i.test(line) && line.length > 80) continue;
    if (/^for\s+(?:rs\.?|pkr)\s*[\d,]+/i.test(line) && titleLower.includes('rs.')) continue;
    if (/(?:dine[-\s]?in|take[-\s]?away|delivery|minimum\s+(?:spend|bill|order)|per\s+(?:card|day|month|transaction)|valid\s+(?:on|at|from)|time:|menu)/i.test(line)) {
      kept.push(line.replace(/\.$/, ''));
    }
    if (kept.length >= 2) break;
  }
  return kept.length ? `${kept.join('. ')}.` : undefined;
}

export async function buildPeekabooCatalog() {
  const [cardsRaw, dealsRaw, entitiesRaw, branchesRaw] = await Promise.all([
    readFile('data/karachi/peekaboo-cards.json', 'utf8').then(JSON.parse),
    readFile('data/karachi/peekaboo-deals.json', 'utf8').then(JSON.parse),
    readFile('data/karachi/peekaboo-entities.json', 'utf8').then(JSON.parse),
    readFile('data/karachi/peekaboo-branches.json', 'utf8').then(JSON.parse),
  ]);

  const entityMap = new Map(entitiesRaw.entities.map((e) => [e.id, e]));
  const branchMap = new Map(branchesRaw.branches.map((b) => [b.id, b]));
  const branchesByEntity = new Map();
  for (const b of branchesRaw.branches) {
    if (!inBounds(b, karachiBounds)) continue;
    const list = branchesByEntity.get(b.entityId) ?? [];
    list.push(b);
    branchesByEntity.set(b.entityId, list);
  }

  const cardByTypeId = new Map();
  for (const c of cardsRaw.cards) {
    if (isTestRecord(c.bank) || isTestRecord(c.name)) continue;
    cardByTypeId.set(c.typeId, { id: `pkb-${c.typeId}`, bank: cleanIssuer(c.bank), name: c.name.trim() });
  }
  for (const d of dealsRaw.deals) {
    if (isTestRecord(d.sourceEntityName) || isTestRecord(d.title)) continue;
    const bank = cleanIssuer(d.sourceEntityName);
    if (!bank) continue;
    for (const a of d.associations || []) {
      if (!cardByTypeId.has(a.typeId) && !isTestRecord(a.name)) {
        cardByTypeId.set(a.typeId, { id: `pkb-${a.typeId}`, bank, name: a.name.trim() });
      }
    }
  }

  const usedCardIds = new Set();
  const offersById = {};
  const offerIdsByBranchId = new Map();
  let linkedDeals = 0;

  for (const d of dealsRaw.deals) {
    if (isTestRecord(d.sourceEntityName) || isTestRecord(d.title) || isTestRecord(d.targetEntityName)) continue;
    const entity = entityMap.get(d.targetEntityId);
    const slug = entity?.slug || 'offer';
    const cardIds = [...new Set((d.associations || [])
      .map((a) => cardByTypeId.has(a.typeId) ? `pkb-${a.typeId}` : null)
      .filter(Boolean))];
    if (d.kind === 'card' && !cardIds.length) continue;

    let branchIds = Object.keys(d.targetBranches || {})
      .map(Number)
      .filter((id) => branchMap.has(id) && inBounds(branchMap.get(id), karachiBounds));
    let branchConfirmed = branchIds.length > 0;

    if (!branchIds.length) {
      const entBranches = branchesByEntity.get(d.targetEntityId) ?? [];
      if (!entBranches.length) continue;
      branchIds = entBranches.map((b) => b.id);
      branchConfirmed = false;
    }

    const startsOn = d.startDate?.slice(0, 10);
    const endsOn = d.endDate?.slice(0, 10);
    const rate = d.percentageValue > 0 ? d.percentageValue : 0;
    const cap = extractCap(d.title, d.description);
    const days = extractDays(d.title, d.description);
    const terms = summarizeTerms(d.title, d.description);
    const issuer = cleanIssuer(d.sourceEntityName) || entity?.name || d.targetEntityName;
    const source = d.kind === 'brand'
      ? `https://peekaboo.guru/karachi/brand-offer/${d.targetEntityId}/${d.dealId}/${slug}`
      : `https://peekaboo.guru/karachi/card-deal/${d.targetEntityId}/${d.sourceOriginalId ?? d.sourceEntityId}/${d.dealId}/${slug}`;
    const offerId = `pkb-deal-${d.dealId}`;

    offersById[offerId] = {
      id: offerId,
      issuer,
      ...(rate ? { rate } : { label: d.title.trim() }),
      ...(rate && /\bup\s*to\b/i.test(d.title) ? { upTo: true } : {}),
      ...(cap ? { cap } : {}),
      ...(days ? { days } : {}),
      ...(terms ? { terms } : {}),
      ...(validDay(startsOn) ? { startsOn } : {}),
      ...(validDay(endsOn) ? { endsOn } : {}),
      cardIds,
      branchConfirmed,
      source,
      sourceLabel: 'Peekaboo Guru',
    };

    for (const id of cardIds) usedCardIds.add(id);
    linkedDeals++;
    for (const branchId of branchIds) {
      const list = offerIdsByBranchId.get(branchId) ?? [];
      list.push(offerId);
      offerIdsByBranchId.set(branchId, list);
    }
  }

  const cards = [...cardByTypeId.values()]
    .filter((c) => usedCardIds.has(c.id))
    .sort((a, b) => a.bank.localeCompare(b.bank) || a.name.localeCompare(b.name));

  const places = [];
  for (const b of branchesRaw.branches) {
    if (!inBounds(b, karachiBounds)) continue;
    const entity = entityMap.get(b.entityId);
    if (!entity || isTestRecord(entity.name)) continue;
    const area = extractArea(b.name, b.address);
    const address = cleanAddress(b.address);
    const cuisine = extractCuisine(entity);
    const hours = formatHours(b);
    const phone = b.contactNumber || entity.contactNumber?.[0];
    const offerIds = offerIdsByBranchId.get(b.id) ?? [];

    places.push({
      id: `peekaboo/branch-${b.id}`,
      name: entity.name.trim(),
      category: classifyCategory(entity, b.name),
      lat: b.lat,
      lon: b.lon,
      ...(area ? { area } : {}),
      ...(address ? { address } : {}),
      ...(cuisine ? { cuisine } : {}),
      ...(hours ? { hours } : {}),
      ...(phone ? { phone } : {}),
      ...(entity.rating ? { rating: entity.rating } : {}),
      ...(entity.slug ? { locationSource: `https://peekaboo.guru/karachi/detail/${entity.id}/${entity.slug}` } : {}),
      ...(offerIds.length ? { offerIds } : {}),
    });
  }

  places.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  return {
    source: 'https://peekaboo.guru/karachi',
    normalizedAt: new Date().toISOString(),
    stats: {
      places: places.length,
      placesWithOffers: places.filter((p) => p.offerIds?.length).length,
      cards: cards.length,
      linkedDeals,
    },
    cards,
    offers: offersById,
    places,
  };
}

async function writeCompactCatalog(filePath, catalog) {
  const abs = resolve(filePath);
  await mkdir(dirname(abs), { recursive: true });
  const lines = [
    '{',
    `  "source": ${JSON.stringify(catalog.source)},`,
    `  "normalizedAt": ${JSON.stringify(catalog.normalizedAt)},`,
    `  "stats": ${JSON.stringify(catalog.stats)},`,
    `  "cards": [\n${catalog.cards.map((c) => `    ${JSON.stringify(c)}`).join(',\n')}\n  ],`,
    `  "offers": {\n${Object.entries(catalog.offers).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n  },`,
    `  "places": [\n${catalog.places.map((p) => `    ${JSON.stringify(p)}`).join(',\n')}\n  ]`,
    '}',
  ];
  await writeFile(abs, `${lines.join('\n')}\n`, 'utf8');
}

if (import.meta.url === `file:///${process.argv[1].replaceAll('\\', '/')}`) {
  const catalog = await buildPeekabooCatalog();
  await writeCompactCatalog('data/karachi/peekaboo-catalog.json', catalog);
  console.log('Normalized Peekaboo catalog:', catalog.stats);
}
