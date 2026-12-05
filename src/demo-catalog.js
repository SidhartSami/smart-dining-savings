export const cardProducts = [
  { id: 'demo-platinum', label: 'Demo Bank Platinum' },
  { id: 'demo-signature', label: 'Sample Bank Signature' },
];

export const branches = [
  {
    id: 'olive-table',
    name: 'Olive Table',
    area: 'Gulberg',
    cuisine: 'Italian',
    serviceChargeBps: 500,
    taxBps: 0,
  },
  {
    id: 'saffron-courtyard',
    name: 'Saffron Courtyard',
    area: 'Gulberg',
    cuisine: 'Pakistani',
    serviceChargeBps: 0,
    taxBps: 0,
  },
];

const demoTerms = {
  startsOn: '2026-12-01',
  endsOn: '2026-12-31',
  minimumSpend: 200_000,
  weekdays: [0, 1, 2, 3, 4, 5, 6],
};

export const offers = [
  {
    ...demoTerms,
    id: 'olive-platinum',
    branchId: 'olive-table',
    cardProductId: 'demo-platinum',
    discountBps: 3000,
    cap: 50_000,
  },
  {
    ...demoTerms,
    id: 'olive-signature',
    branchId: 'olive-table',
    cardProductId: 'demo-signature',
    discountBps: 2000,
    cap: 150_000,
  },
  {
    ...demoTerms,
    id: 'saffron-platinum',
    branchId: 'saffron-courtyard',
    cardProductId: 'demo-platinum',
    discountBps: 1500,
    cap: 100_000,
  },
];
