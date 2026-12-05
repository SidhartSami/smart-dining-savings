'use client';

import { ArrowLeft, ArrowUpRight, CalendarDays, CreditCard, MapPin, Navigation, Phone, Star, Tag } from 'lucide-react';
import { Button } from 'glisse';
import { dateLabel, money } from '../../src/display.js';
import { discountLabel, foodLabels } from '../../src/karachi-map.js';
import { photoForOffer, photoForPlace } from '../../src/karachi-photos.js';
import { CardArtwork } from './card-artwork.jsx';
import { PhotoCredit, VenuePhoto } from './venue-photo.jsx';

export function PlacePanel({ row, cards, selected, onClose, onCards }) {
  const { place, offers, distance } = row;
  const cardsById = new Map(cards.map((card) => [card.id, card]));
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`;
  const reference = place.website || place.locationSource || `https://www.openstreetmap.org/${place.id}`;
  const sourceText = place.website ? 'Restaurant website' : reference.includes('peekaboo.guru') ? 'Peekaboo Guru' : place.locationSource ? 'Location source' : 'OpenStreetMap';
  const photo = photoForPlace(place);

  return (
    <article className="map-place-detail" aria-labelledby="place-title">
      <Button size="md" icon={<ArrowLeft />} onClick={onClose}>Back to places</Button>
      <h2 id="place-title">{place.name}</h2>
      <figure className="venue-photo-figure">
        <VenuePhoto photo={photo} className="venue-photo-hero" sizes="(max-width: 760px) 100vw, 640px" />
        <figcaption><PhotoCredit photo={photo} /></figcaption>
      </figure>
      <p className="map-secondary">{foodLabels[place.category]}{place.rating ? <> · <Star size={13} aria-hidden="true" /> {Number(place.rating).toFixed(1)}</> : null}</p>
      <p className="map-secondary"><MapPin size={16} aria-hidden="true" /> {[place.address, place.area && !place.address?.toLowerCase().includes(place.area.toLowerCase()) ? place.area : '', 'Karachi'].filter(Boolean).join(', ')} · {distance.toFixed(1)} km</p>
      {place.cuisine && <p className="map-secondary">Cuisine · {place.cuisine.replaceAll('_', ' ').replaceAll(';', ', ')}</p>}
      {place.hours && <p className="map-secondary"><CalendarDays size={16} aria-hidden="true" /> {place.hours}</p>}
      <div className="map-place-links">
        <a href={directions} target="_blank" rel="noreferrer"><Navigation size={16} aria-hidden="true" /> Directions</a>
        {place.phone && <a href={`tel:${place.phone}`}><Phone size={15} aria-hidden="true" /> Call</a>}
        <a href={reference} target="_blank" rel="noreferrer">{sourceText} <ArrowUpRight size={15} aria-hidden="true" /></a>
      </div>
      <section className="map-offers" aria-labelledby="card-offers-title">
        <h3 id="card-offers-title"><Tag size={17} aria-hidden="true" /> Card offers</h3>
        {offers.length > 0 ? offers.map((offer) => {
          const matchingCards = offer.cardIds.map((id) => cardsById.get(id)).filter(Boolean);
          const cardsText = matchingCards.map((card) => card.name).join(', ');
          const offerPhoto = matchingCards.length ? null : photoForOffer(offer, place);
          return (
            <article className="map-offer" key={offer.id}>
              {offerPhoto ? <figure className="venue-photo-figure map-offer-figure">
                <VenuePhoto photo={offerPhoto} className="venue-photo-offer" sizes="(max-width: 760px) 100vw, 616px" />
                <figcaption><PhotoCredit photo={offerPhoto} /></figcaption>
              </figure> : <div className="map-offer-art" aria-hidden="true">
                {matchingCards.slice(0, 3).map((card) => <CardArtwork key={card.id} card={card} />)}
                {matchingCards.length > 3 && <span>+{matchingCards.length - 3}</span>}
              </div>}
              <div><strong>{discountLabel(offer)}</strong>{offer.cap && <span>Max {money(offer.cap * 100)}</span>}</div>
              <p>{cardsText ? `${offer.issuer} · ${cardsText}` : `${offer.issuer} · Brand offer`}</p>
              {offer.days && <p>{offer.days} only</p>}
              {offer.terms && <p>{offer.terms}</p>}
              <p className="map-secondary">{offer.publishedOn && `Published ${dateLabel(offer.publishedOn)}. `}{offer.endsOn ? `Through ${dateLabel(offer.endsOn)}` : 'End date unpublished'}. {!offer.branchConfirmed && 'Confirm participation with this branch.'}</p>
              <a href={offer.source} target="_blank" rel="noreferrer">{offer.sourceLabel ?? 'Bank notice'} <ArrowUpRight size={14} aria-hidden="true" /></a>
            </article>
          );
        }) : <p className="map-empty">{selected.length && place.offers.length
          ? 'The listed offers don’t match your selected cards.'
          : 'There are no sourced card offers for this place yet.'}</p>}
        {!selected.length && <Button icon={<CreditCard />} onClick={onCards}>Choose my cards</Button>}
      </section>
    </article>
  );
}
