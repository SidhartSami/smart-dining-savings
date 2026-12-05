'use client';

import { ArrowLeft, ArrowUpRight, CalendarDays, CreditCard, MapPin, Navigation, Tag, Utensils } from 'lucide-react';
import { Button } from 'glisse';
import { dateLabel, money } from '../../src/display.js';
import { discountLabel, foodLabels } from '../../src/karachi-map.js';

export function PlacePanel({ row, cards, selected, onClose, onCards }) {
  const { place, offers, distance } = row;
  const cardNames = new Map(cards.map((card) => [card.id, card.name]));
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`;
  const reference = place.website || place.locationSource || `https://www.openstreetmap.org/${place.id}`;

  return (
    <article className="map-place-detail" aria-labelledby="place-title">
      <Button size="md" icon={<ArrowLeft />} onClick={onClose}>Back to places</Button>
      <div className={`place-hero ${place.category}`}>
        <Utensils size={39} aria-hidden="true" />
        <span>{foodLabels[place.category]}</span>
      </div>
      <h2 id="place-title">{place.name}</h2>
      <p className="map-secondary"><MapPin size={16} aria-hidden="true" /> {[place.address, place.area, 'Karachi'].filter(Boolean).join(', ')} · {distance.toFixed(1)} km</p>
      {place.cuisine && <p className="map-secondary">Cuisine · {place.cuisine.replaceAll('_', ' ').replaceAll(';', ', ')}</p>}
      {place.hours && <p className="map-secondary"><CalendarDays size={16} aria-hidden="true" /> {place.hours}</p>}
      <div className="map-place-links">
        <a href={directions} target="_blank" rel="noreferrer"><Navigation size={16} aria-hidden="true" /> Directions</a>
        <a href={reference} target="_blank" rel="noreferrer">{place.website ? 'Restaurant website' : place.locationSource ? 'Location source' : 'OpenStreetMap'} <ArrowUpRight size={15} aria-hidden="true" /></a>
      </div>
      <section className="map-offers" aria-labelledby="card-offers-title">
        <h3 id="card-offers-title"><Tag size={17} aria-hidden="true" /> Card offers</h3>
        {offers.length > 0 ? offers.map((offer) => (
          <article className="map-offer" key={offer.id}>
            <div><strong>{discountLabel(offer)}</strong>{offer.cap && <span>Max {money(offer.cap * 100)}</span>}</div>
            <p>{offer.issuer} · {offer.cardIds.map((id) => cardNames.get(id)).join(', ')}</p>
            {offer.days && <p>{offer.days} only</p>}
            {offer.terms && <p>{offer.terms}</p>}
            <p className="map-secondary">{offer.publishedOn && `Published ${dateLabel(offer.publishedOn)}. `}{offer.endsOn ? `Through ${dateLabel(offer.endsOn)}` : 'End date unpublished'}. {!offer.branchConfirmed && 'Confirm participation with this branch.'}</p>
            <a href={offer.source} target="_blank" rel="noreferrer">{offer.sourceLabel ?? 'Bank notice'} <ArrowUpRight size={14} aria-hidden="true" /></a>
          </article>
        )) : <p className="map-empty">{selected.length && place.offers.length
          ? 'The listed offers don’t match your selected cards.'
          : 'There are no sourced card offers for this place yet.'}</p>}
        {!selected.length && <Button icon={<CreditCard />} onClick={onCards}>Choose my cards</Button>}
      </section>
    </article>
  );
}
