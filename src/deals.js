const basisPoints = 10_000;

function percentage(amount, rate) {
  return Math.floor((amount * rate + basisPoints / 2) / basisPoints);
}

export function payable(subtotal, { serviceChargeBps, taxBps }) {
  const serviceCharge = percentage(subtotal, serviceChargeBps);
  return subtotal + serviceCharge + percentage(subtotal + serviceCharge, taxBps);
}

export function compareDeals({ branch, offers, cardProductIds, subtotal, diningDate }) {
  const cardProducts = new Set(cardProductIds);
  const weekday = new Date(diningDate).getUTCDay();
  const baseline = payable(subtotal, branch);

  return offers
    .filter((offer) =>
      offer.branchId === branch.id &&
      cardProducts.has(offer.cardProductId) &&
      diningDate >= offer.startsOn &&
      diningDate <= offer.endsOn &&
      offer.weekdays.includes(weekday) &&
      subtotal >= offer.minimumSpend
    )
    .map((offer) => {
      const discount = Math.min(percentage(subtotal, offer.discountBps), offer.cap ?? subtotal);
      const estimatedTotal = payable(subtotal - discount, branch);
      return { ...offer, discount, estimatedTotal, estimatedSavings: baseline - estimatedTotal };
    })
    .sort((a, b) => b.estimatedSavings - a.estimatedSavings || a.id.localeCompare(b.id));
}
