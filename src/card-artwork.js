export function cardArtworkPath(id) {
  return typeof id === 'string' && /^[a-z0-9-]{1,80}$/.test(id) ? `/card-art/${id}.png` : null;
}

const issuerPages = [
  [/meezan bank/i, /visa infinite/i, 'https://www.meezanbank.com/visa-infinite-debit-card/'],
  [/meezan bank/i, /(?:world.*mastercard|mastercard.*world)/i, 'https://www.meezanbank.com/world-debit-card/'],
  [/meezan bank/i, /visa/i, 'https://www.meezanbank.com/visa-debit-card/'],
  [/^bankislami$/i, /debit|paypak/i, 'https://bankislami.com.pk/digital-channel/debitcards/'],
  [/allied bank/i, /visa platinum debit/i, 'https://www.abl.com/personal/cards/debit-cards/visa-platinum-debit-card/'],
  [/allied bank/i, /visa premium debit/i, 'https://www.abl.com/personal/cards/debit-cards/visa-premium-debit-card/'],
  [/bank alfalah/i, /visa platinum credit/i, 'https://www.bankalfalah.com/personal-banking/credit-cards/visa-platinum-credit-card/'],
  [/bank alfalah/i, /american express gold/i, 'https://www.bankalfalah.com/personal-banking/credit-cards/american-express-gold-credit-card/'],
  [/bank al habib/i, /debit/i, 'https://www.bankalhabib.com/cards'],
];

export function issuerArtworkPage(card) {
  return issuerPages.find(([bank, product]) => bank.test(card.bank) && product.test(card.name))?.[2] ?? null;
}
