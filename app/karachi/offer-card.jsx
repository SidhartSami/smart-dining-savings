import { ArrowUpRight, Building2, CalendarDays, Check, CreditCard, Tag } from 'lucide-react';
import { dateLabel, money } from '../../src/display.js';
import { discountLabel } from '../../src/karachi-map.js';
import { photoForOffer } from '../../src/karachi-photos.js';
import { CardArtwork } from './card-artwork.jsx';
import { PhotoCredit, VenuePhoto } from './venue-photo.jsx';

function EligibleCard({ card, saved }) {
  return <li className="offer-eligible-card">
    <CardArtwork card={card} />
    <strong>{card.name}</strong>
    {saved && <span className="offer-status is-saved"><Check size={13} aria-hidden="true" /> Saved</span>}
  </li>;
}

export function OfferCard({ offer, place, cardsById, selected }) {
  const cards = [...new Set(offer.cardIds)].map((id) => cardsById.get(id)).filter(Boolean)
    .sort((a, b) => Number(selected.has(b.id)) - Number(selected.has(a.id)));
  const isCardOffer = offer.cardIds.length > 0;
  const matches = cards.some((card) => selected.has(card.id));
  const photo = isCardOffer ? null : photoForOffer(offer, place);
  const shownCards = cards.slice(0, 3);
  const extraCards = cards.slice(3);
  const status = matches ? 'Matches your cards' : isCardOffer ? 'Card offer' : 'Merchant offer';
  const StatusIcon = matches ? Check : isCardOffer ? CreditCard : Tag;
  const IssuerIcon = isCardOffer ? Building2 : Tag;

  return <article className="map-offer">
    <header className="offer-card-header">
      {offer.issuer && <p className="offer-issuer"><IssuerIcon size={17} aria-hidden="true" /> <span>{offer.issuer}</span></p>}
      <span className={`offer-status${matches ? ' is-saved' : ''}`}><StatusIcon size={13} aria-hidden="true" /> {status}</span>
    </header>
    <div className="offer-value">
      <h4>{discountLabel(offer)}</h4>
      {offer.cap && <span>Max {money(offer.cap * 100)}</span>}
    </div>
    {photo && <figure className="venue-photo-figure">
      <VenuePhoto photo={photo} className="venue-photo-offer" sizes="(max-width: 760px) 100vw, 616px" />
      <figcaption><PhotoCredit photo={photo} /></figcaption>
    </figure>}
    {isCardOffer && <div className="offer-eligible">
      <p className="offer-section-label">Eligible card products</p>
      {cards.length ? <>
        <ul className="offer-eligible-list">
          {shownCards.map((card) => <EligibleCard key={card.id} card={card} saved={selected.has(card.id)} />)}
        </ul>
        {extraCards.length > 0 && <details className="offer-extra-cards">
          <summary>Show {extraCards.length} more {extraCards.length === 1 ? 'card' : 'cards'}</summary>
          <ul className="offer-eligible-list">
            {extraCards.map((card) => <EligibleCard key={card.id} card={card} saved={selected.has(card.id)} />)}
          </ul>
        </details>}
      </> : <p>Confirm eligible card products with the issuer.</p>}
    </div>}
    <div className="offer-facts">
      <span><CalendarDays size={14} aria-hidden="true" /> {offer.endsOn ? `Through ${dateLabel(offer.endsOn)}` : 'End date unpublished'}</span>
      {offer.days && <span>{offer.days}</span>}
    </div>
    {offer.terms && <p className="offer-terms">{offer.terms}</p>}
    {(offer.source || offer.publishedOn || !offer.branchConfirmed) && <div className="offer-source">
      {(offer.publishedOn || !offer.branchConfirmed) && <p className="map-secondary">
        {offer.publishedOn && `Published ${dateLabel(offer.publishedOn)}.`}
        {offer.publishedOn && !offer.branchConfirmed && ' '}
        {!offer.branchConfirmed && 'Confirm participation with this branch.'}
      </p>}
      {offer.source && <a href={offer.source} target="_blank" rel="noreferrer">{offer.sourceLabel ?? 'Bank notice'} <ArrowUpRight size={14} aria-hidden="true" /></a>}
    </div>}
  </article>;
}
