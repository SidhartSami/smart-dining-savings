'use client';

import { useMemo, useState } from 'react';
import {
  Camera,
  CreditCard,
  Crosshair,
  MapPin,
  MessageSquare,
  Navigation,
  Search,
  Star,
} from 'lucide-react';
import { buildHomeFeed } from '../../src/home-feed.js';
import { discountLabel, foodLabels } from '../../src/karachi-map.js';
import { photoForPlace } from '../../src/karachi-photos.js';
import BrandLogo from '../components/brand-logo.jsx';
import { CardArtwork } from './card-artwork.jsx';
import { PhotoCredit, VenuePhoto } from './venue-photo.jsx';
import './home-feed.css';

const CATEGORIES = [
  ['all', 'All dining'],
  ['restaurant', 'Restaurants'],
  ['cafe', 'Cafes'],
  ['fast_food', 'Fast food'],
];

const SORTS = [
  ['recommended', 'Recommended'],
  ['nearest', 'Nearest'],
  ['discount', 'Biggest off'],
];

export default function HomeFeed({
  catalog,
  savedCardIds = [],
  reference,
  hasLiveLocation = false,
  locating = false,
  locationStatus = '',
  date,
  onLocate,
  onOpenScan,
  onOpenCards,
  onOpenPlace,
  onAskPlace,
}) {
  const [term, setTerm] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('recommended');
  const [onlySavedCards, setOnlySavedCards] = useState(false);
  const [limit, setLimit] = useState(24);

  const cardById = useMemo(
    () => new Map((catalog.cards ?? []).map((card) => [card.id, card])),
    [catalog.cards],
  );

  const savedCardObjects = useMemo(
    () => savedCardIds.map((id) => cardById.get(id)).filter(Boolean),
    [savedCardIds, cardById],
  );
  const savedCardSet = useMemo(() => new Set(savedCardIds), [savedCardIds]);

  const feed = useMemo(
    () =>
      buildHomeFeed(catalog, {
        savedCardIds,
        center: reference,
        date,
        category,
        term,
        sort,
        limit,
        onlySavedCards: onlySavedCards && savedCardIds.length > 0,
      }),
    [catalog, savedCardIds, reference, date, category, term, sort, limit, onlySavedCards],
  );

  const subtitle = useMemo(() => {
    const placeLabel = hasLiveLocation ? 'your location' : 'central Karachi';
    if (savedCardIds.length > 0) {
      return `${feed.stats.matchedPlacesCount} offers match your ${savedCardIds.length === 1 ? 'card' : `${savedCardIds.length} cards`} · sorted by savings and distance from ${placeLabel}`;
    }
    return `${feed.stats.totalPlacesWithOffers} active Karachi card offers · sorted by savings and distance from ${placeLabel}`;
  }, [feed.stats.matchedPlacesCount, feed.stats.totalPlacesWithOffers, hasLiveLocation, savedCardIds.length]);

  return (
    <section className="sd-feed" aria-labelledby="sd-feed-title">
      <div className="sd-feed-inner">
        <header className="sd-feed-header">
          <div className="sd-feed-heading">
            <div className="brand-lockup sd-feed-brand"><BrandLogo /></div>
            <h1 id="sd-feed-title">Nearby offers</h1>
            <p>{subtitle}</p>
          </div>
          <div className="sd-feed-header-actions">
            <button
              type="button"
              className={`sd-loc-pill ${hasLiveLocation ? 'sd-loc-pill--active' : ''}`}
              disabled={locating}
              onClick={onLocate}
            >
              <Crosshair size={16} strokeWidth={1.65} aria-hidden="true" />
              <span>{locating ? 'Locating' : hasLiveLocation ? 'Near you' : 'Use location'}</span>
            </button>
            <button type="button" className="button small" onClick={onOpenScan}>
              <Camera size={16} strokeWidth={1.65} aria-hidden="true" />
              <span>Scan cards</span>
            </button>
          </div>
        </header>

        {locationStatus && (
          <div className="sd-feed-loc-notice" role="status">
            <span>{locationStatus}</span>
          </div>
        )}

        {savedCardObjects.length === 0 ? (
          <div className="sd-feed-onboard-banner">
            <div className="sd-feed-onboard-copy">
              <h2>Match deals to the cards in your wallet</h2>
              <p>
                Upload a quick photo of your bank cards and we will detect each card name, save it to your profile, and rank your highest nearby discounts first.
              </p>
            </div>
            <div className="sd-feed-onboard-actions">
              <button type="button" className="button" onClick={onOpenScan}>
                <Camera size={16} strokeWidth={1.65} aria-hidden="true" />
                <span>Scan card photo</span>
              </button>
              <button type="button" className="button outline" onClick={onOpenCards}>
                <span>Pick manually</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="sd-feed-cards-strip" aria-label="Saved cards">
            {savedCardObjects.slice(0, 4).map((card) => (
              <span key={card.id} className="sd-saved-chip">
                <CardArtwork card={card} className="sd-saved-card-artwork" />
                <span>{card.bank} {card.name}</span>
              </span>
            ))}
            {savedCardObjects.length > 4 && (
              <button type="button" className="sd-saved-chip sd-saved-chip--action" onClick={onOpenCards}>
                <span>+{savedCardObjects.length - 4} more</span>
              </button>
            )}
            <button type="button" className="sd-saved-chip sd-saved-chip--action" onClick={onOpenScan}>
              <Camera size={14} strokeWidth={1.65} aria-hidden="true" />
              <span>Add via photo</span>
            </button>
          </div>
        )}

        <div className="sd-feed-controls">
          <div className="sd-feed-search-row">
            <div className="sd-search-box">
              <Search size={16} strokeWidth={1.65} aria-hidden="true" />
              <input
                type="search"
                value={term}
                onChange={(e) => {
                  setTerm(e.target.value);
                  setLimit(24);
                }}
                placeholder="Search restaurants, areas, cuisines, or banks"
                aria-label="Search nearby Karachi offers"
              />
            </div>

            <div className="sd-sort-group" role="group" aria-label="Sort offers">
              {SORTS.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className="sd-sort-btn"
                  aria-pressed={sort === value}
                  onClick={() => setSort(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="sd-filter-row">
            <div className="sd-category-chips" role="group" aria-label="Dining categories">
              {CATEGORIES.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className="sd-chip"
                  aria-pressed={category === value}
                  onClick={() => {
                    setCategory(value);
                    setLimit(24);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {savedCardIds.length > 0 && (
              <button
                type="button"
                className="sd-chip"
                aria-pressed={onlySavedCards}
                onClick={() => {
                  setOnlySavedCards((v) => !v);
                  setLimit(24);
                }}
              >
                <CreditCard size={14} strokeWidth={1.65} aria-hidden="true" />
                <span>My cards only</span>
              </button>
            )}
          </div>
        </div>

        {feed.items.length > 0 ? (
          <div className="sd-feed-grid">
            {feed.items.map((item) => {
              const { place, distance, bestOffer, matchesUserCard, allOffersCount } = item;
              const photo = photoForPlace(place);
              const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`;
              const eligibleCards = (bestOffer.cardIds ?? []).map((id) => cardById.get(id)).filter(Boolean);
              const featuredCard = eligibleCards.find((card) => savedCardSet.has(card.id)) ?? eligibleCards[0];
              const cardDisplay = featuredCard ? `${featuredCard.bank} ${featuredCard.name}` : bestOffer.issuer || 'Merchant offer';
              const extraCards = Math.max(0, eligibleCards.length - 1);

              return (
                <article
                  key={place.id}
                  className={`sd-offer-card ${matchesUserCard ? 'sd-offer-card--matched' : ''}`}
                >
                  <figure className="venue-photo-figure">
                    <VenuePhoto photo={photo} className="sd-offer-photo" sizes="(max-width: 720px) calc(100vw - 66px), (max-width: 1072px) calc(50vw - 56px), 480px" />
                    <figcaption><PhotoCredit photo={photo} /></figcaption>
                  </figure>
                  <div className="sd-offer-top">
                    <div className="sd-offer-identity">
                      <h3 className="sd-offer-name">{place.name}</h3>
                      <div className="sd-offer-sub">
                        <span>{distance.toFixed(1)} km</span>
                        <span>·</span>
                        <span>{place.area || foodLabels[place.category]}</span>
                        {place.rating ? (
                          <>
                            <span>·</span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              <Star size={12} strokeWidth={1.75} aria-hidden="true" />
                              {Number(place.rating).toFixed(1)}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>

                    <span
                      className={`sd-discount-pill ${matchesUserCard ? 'sd-discount-pill--matched' : ''}`}
                    >
                      {discountLabel(bestOffer)}
                    </span>
                  </div>

                  <div
                    className={`sd-offer-card-row ${matchesUserCard ? 'sd-offer-card-row--matched' : ''}`}
                  >
                    {featuredCard && <CardArtwork card={featuredCard} className="sd-offer-card-artwork" />}
                    <div className="sd-offer-card-copy">
                      <strong>{matchesUserCard ? `Matches ${cardDisplay}` : cardDisplay}</strong>
                      <div className="sd-offer-card-extra">
                        {extraCards > 0 && <span>+{extraCards} eligible {extraCards === 1 ? 'card' : 'cards'}</span>}
                        {bestOffer.cap ? <span>Cap Rs. {Number(bestOffer.cap).toLocaleString('en-PK')}</span> : null}
                        {bestOffer.days && <span>{bestOffer.days}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="sd-offer-footer">
                    <div className="sd-offer-links">
                      <button
                        type="button"
                        className="sd-offer-link"
                        onClick={() => onOpenPlace(place.id)}
                      >
                        <MapPin size={14} strokeWidth={1.65} aria-hidden="true" />
                        <span>View on map</span>
                      </button>

                      <button
                        type="button"
                        className="sd-offer-link sd-offer-link--muted"
                        onClick={() => onAskPlace(place)}
                      >
                        <MessageSquare size={14} strokeWidth={1.65} aria-hidden="true" />
                        <span>Ask concierge</span>
                      </button>

                      <a
                        className="sd-offer-link sd-offer-link--muted"
                        href={directionsUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Navigation size={14} strokeWidth={1.65} aria-hidden="true" />
                        <span>Directions</span>
                      </a>
                    </div>

                    {allOffersCount > 1 && (
                      <span className="subtle tabular">
                        {allOffersCount} offers
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="sd-feed-empty">
            <p>No active offers match these filters right now.</p>
            <div className="actions">
              {(term || category !== 'all' || onlySavedCards) && (
                <button
                  type="button"
                  className="button outline small"
                  onClick={() => {
                    setTerm('');
                    setCategory('all');
                    setOnlySavedCards(false);
                  }}
                >
                  Clear filters
                </button>
              )}
              {savedCardIds.length === 0 && (
                <button type="button" className="button small" onClick={onOpenScan}>
                  Scan your cards
                </button>
              )}
            </div>
          </div>
        )}

        {feed.total > limit && (
          <button
            type="button"
            className="button outline sd-feed-more"
            onClick={() => setLimit((n) => n + 24)}
          >
            Show more offers
          </button>
        )}
      </div>
    </section>
  );
}
