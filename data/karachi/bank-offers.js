const issuer = 'BankIslami';
const source = 'https://bankislami.com.pk/wp-content/uploads/2026/11/Discount-Newsletter-November-20-Nov-26.pdf#page=4';
const titanium = 'bankislami-titanium';
const classic = 'bankislami-classic';
const paypak = 'bankislami-paypak';

export const mapCards = [
  { id: titanium, bank: issuer, name: 'Mastercard Titanium Debit' },
  { id: classic, bank: issuer, name: 'Mastercard Classic Debit' },
  { id: paypak, bank: issuer, name: 'PayPak Debit' },
];

// Branch participation and end dates are unspecified in the bank's city-wide notice.
const notice = { issuer, source, publishedOn: '2026-11-20' };

export const bankOffers = [
  { ...notice, id: 'ooko-card', names: ['OOKO Pizza', 'OOKO'], rate: 25, upTo: true, cardIds: [titanium, classic, paypak] },
  { ...notice, id: 'mizaaj-titanium', names: ['Mizaaj'], rate: 25, cap: 4000, days: 'Tuesday and Wednesday', cardIds: [titanium] },
  { ...notice, id: 'mizaaj-classic', names: ['Mizaaj'], rate: 10, cap: 2500, days: 'Tuesday and Wednesday', cardIds: [classic] },
  { ...notice, id: 'nihari-inn-card', names: ['Nihari Inn', 'The Nihari Inn'], rate: 10, cardIds: [titanium, classic, paypak] },
  { ...notice, id: 'maxims-mastercard', names: ["Maxim’s Restaurant", "Maxim’s"], rate: 20, cardIds: [titanium, classic] },
  { ...notice, id: 'maxims-paypak', names: ["Maxim’s Restaurant", "Maxim’s"], rate: 15, upTo: true, cardIds: [paypak] },
];
