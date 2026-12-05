const issuer = 'BankIslami';
const source = 'https://bankislami.com.pk/wp-content/uploads/2026/11/Discount-Newsletter-November-20-Nov-26.pdf#page=4';
const titanium = 'bankislami-titanium';
const classic = 'bankislami-classic';
const paypak = 'bankislami-paypak';

const bankIslamiCards = [
  { id: titanium, bank: issuer, name: 'Mastercard Titanium Debit' },
  { id: classic, bank: issuer, name: 'Mastercard Classic Debit' },
  { id: paypak, bank: issuer, name: 'PayPak Debit' },
];

// Branch participation and end dates are unspecified in the bank's city-wide notice.
const notice = { issuer, source, publishedOn: '2026-11-20' };

const bankIslamiOffers = [
  { ...notice, id: 'ooko-card', names: ['OOKO Pizza', 'OOKO'], rate: 25, upTo: true, cardIds: [titanium, classic, paypak] },
  { ...notice, id: 'mizaaj-titanium', names: ['Mizaaj', 'Mizaaj Restaurant'], rate: 25, cap: 4000, days: 'Tuesday and Wednesday', cardIds: [titanium] },
  { ...notice, id: 'mizaaj-classic', names: ['Mizaaj', 'Mizaaj Restaurant'], rate: 10, cap: 2500, days: 'Tuesday and Wednesday', cardIds: [classic] },
  { ...notice, id: 'nihari-inn-card', names: ['Nihari Inn', 'The Nihari Inn', 'Nihari Inn -Boat Basin'], rate: 10, cardIds: [titanium, classic, paypak] },
  { ...notice, id: 'maxims-mastercard', names: ["Maxim’s Restaurant", "Maxim’s"], rate: 20, cardIds: [titanium, classic] },
  { ...notice, id: 'maxims-paypak', names: ["Maxim’s Restaurant", "Maxim’s"], rate: 15, upTo: true, cardIds: [paypak] },
];

const mizaaj = [
  ['habibmetro-metal-infinite', 'HabibMetro Bank', 'Visa Metal Infinite Debit', 40, 10000],
  ['habibmetro-signature-business', 'HabibMetro Bank', 'Visa Signature Business Debit', 35, 5000],
  ['habibmetro-platinum', 'HabibMetro Bank', 'Visa Platinum Debit', 30, 3000],
  ['ubl-infinite', 'UBL', 'Visa Infinite', 25, 3000, 'Monday through Thursday'],
  ['ubl-mastercard-signature', 'UBL', 'Mastercard Signature', 25, 2500, 'Monday through Thursday'],
  ['askari-signature-debit', 'Askari Bank', 'Visa Signature Debit', 40, 10000],
  ['askari-world-credit', 'Askari Bank', 'Mastercard World Credit', 40, 10000],
  ['meezan-visa-infinite', 'Meezan Bank', 'Visa Infinite Debit', 30, 5000],
  ['meezan-mastercard-world', 'Meezan Bank', 'Mastercard World Debit', 25, 4000],
  ['meezan-visa-platinum', 'Meezan Bank', 'Visa Platinum Debit', 20, 3000],
  ['bahl-visa-signature', 'Bank AL Habib', 'Visa Signature Debit', 20, 2000],
  ['bahl-visa-platinum', 'Bank AL Habib', 'Visa Platinum Debit', 20, 2000],
  ['allied-visa-infinite', 'Allied Bank', 'Visa Infinite Debit', 40, 5000],
  ['allied-visa-premium', 'Allied Bank', 'Visa Premium Debit', 30, 4000],
  ['soneri-visa-infinite', 'Soneri Bank', 'Visa Infinite', 45, 5000],
  ['soneri-visa-signature', 'Soneri Bank', 'Visa Signature', 42, 4000],
  ['js-visa-signature-credit', 'JS Bank', 'Visa Signature Credit', 40, 5000],
  ['js-world-debit', 'JS Bank', 'Mastercard World Debit', 40, 5000],
];

export const mapCards = [...bankIslamiCards, ...mizaaj.map(([id, bank, name]) => ({ id, bank, name }))]
  .sort((a, b) => a.bank.localeCompare(b.bank) || a.name.localeCompare(b.name));

export const bankOffers = [...bankIslamiOffers, ...mizaaj.map(([id, bank, , rate, cap, days]) => ({
  id: `mizaaj-${id}`, issuer: bank, source: 'https://mizaajrestaurant.com/', sourceLabel: 'Restaurant offer list',
  names: ['Mizaaj Restaurant'], rate, cap, ...(days ? { days } : {}), terms: 'Dine-in only.',
  cardIds: [id], branchConfirmed: true,
}))];
