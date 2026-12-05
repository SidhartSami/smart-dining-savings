import Link from 'next/link';
import { BadgePercent, CreditCard } from 'lucide-react';
import { dateLabel, money } from '../../src/display.js';

export const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function OfferTerms({ offer }) {
  return (
    <dl className="terms">
      <div><dt>Minimum spend</dt><dd>{money(offer.minimumSpend)}</dd></div>
      <div><dt>Discount cap</dt><dd>{offer.cap === null ? 'No cap' : money(offer.cap)}</dd></div>
      <div><dt>Valid dates</dt><dd>{dateLabel(offer.startsOn)} to {dateLabel(offer.endsOn)}</dd></div>
      <div><dt>Days</dt><dd>{offer.weekdays.length === 7 ? 'Every day' : offer.weekdays.map((day) => dayLabels[day]).join(', ')}</dd></div>
      {offer.verifiedOn && <div><dt>Reviewed</dt><dd>{dateLabel(offer.verifiedOn)}</dd></div>}
      <div className="terms-note"><dt>Terms</dt><dd>{offer.terms}</dd></div>
    </dl>
  );
}

export default function DealResults({ items, cards, empty = 'No eligible offers match those details.' }) {
  if (!items.length) return <p className="empty">{empty}</p>;
  const cardsById = new Map(cards.map((card) => [card.id, card]));
  return <div className="stack">
    {items.map(({ restaurant, deals }) => (
      <article className="panel deal-group" key={restaurant.id}>
        <div className="section-line"><div><h3><Link href={`/restaurants/${restaurant.id}`}>{restaurant.name}</Link></h3><p className="subtle">{restaurant.cuisine} · {restaurant.area}, {restaurant.city}{restaurant.demo ? ' · Demo' : ''}</p></div></div>
        {deals.map((deal, index) => {
          const card = cardsById.get(deal.cardProductId);
          return <div className="deal-row" key={deal.id}>
            <div><strong><CreditCard size={16} aria-hidden="true" /> {card?.bank} {card?.name}</strong><p className="subtle">{deal.discountBps / 100}% offer · {money(deal.discount)} off subtotal</p></div>
            <div className="deal-values"><span>Est. <strong>{money(deal.estimatedTotal)}</strong></span><span className="pill"><BadgePercent size={14} aria-hidden="true" /> Save {money(deal.estimatedSavings)}</span>{index === 0 && <small>Best card here</small>}</div>
            <details><summary>Offer terms</summary><OfferTerms offer={deal} /></details>
          </div>;
        })}
      </article>
    ))}
  </div>;
}
