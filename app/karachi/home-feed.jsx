'use client';

import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Camera,
  ChevronDown,
  CreditCard,
  MapPin,
  MessageSquare,
  Mic,
  Navigation,
  Search,
  Star,
} from 'lucide-react';
import { buildHomeFeed } from '../../src/home-feed.js';
import { discountLabel, foodLabels } from '../../src/karachi-map.js';
import { photoForOffer, photoForPlace } from '../../src/karachi-photos.js';
import BrandLogo from '../components/brand-logo.jsx';
import { CardArtwork } from './card-artwork.jsx';
import { PhotoCredit } from './venue-photo.jsx';
import './home-feed.css';

const CATEGORY_TILES = [
  { value: 'all', label: 'All', photo: '/dining/pakistani.jpg' },
  { value: 'saved', label: 'My cards', icon: 'card' },
  { value: 'restaurant', label: 'Dining', photo: '/karachi-photos/karachi-biryani.webp' },
  { value: 'cafe', label: 'Cafes', photo: '/karachi-photos/coffee.jpg' },
  { value: 'fast_food', label: 'Fast food', photo: '/karachi-photos/burger.jpg' },
];

const SORTS = [
  ['recommended', 'Recommended'],
  ['nearest', 'Nearest'],
  ['discount', 'Top off'],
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
  onOpenMap,
  onOpenPlace,
  onAskPlace,
  onVoiceSearch,
}) {
  const [term, setTerm] = useState('');
  const [selectedTile, setSelectedTile] = useState('all');
  const [sort, setSort] = useState('recommended');
  const [limit, setLimit] = useState(24);

  const cardById = useMemo(
    () => new Map((catalog.cards ?? []).map((card) => [card.id, card])),
    [catalog.cards],
  );
  const savedCardSet = useMemo(() => new Set(savedCardIds), [savedCardIds]);

  const category = selectedTile === 'saved' ? 'all' : selectedTile;
  const onlySavedCards = selectedTile === 'saved' && savedCardIds.length > 0;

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
        onlySavedCards,
      }),
    [catalog, savedCardIds, reference, date, category, term, sort, limit, onlySavedCards],
  );

  const topPicks = useMemo(() => feed.items.slice(0, 8), [feed.items]);
  const locationLabel = locating
    ? 'Finding location'
    : hasLiveLocation
      ? 'Karachi · Near you'
      : 'Karachi · Central';

  const heroTitle =
    savedCardIds.length > 0
      ? `Up to ${feed.stats.topDiscount || 40}% off with your saved cards`
      : 'Save up to 50% with your bank cards';

  const heroSub =
    savedCardIds.length > 0
      ? `${feed.stats.matchedPlacesCount} nearby Karachi venues match your ${savedCardIds.length === 1 ? 'card' : `${savedCardIds.length} cards`}.`
      : 'Snap a photo of your cards to detect each tier and sort nearby Karachi offers.';

  const heroPhoto = topPicks[0]
    ? (topPicks[0].bestOffer && !topPicks[0].bestOffer.cardIds?.length
        ? photoForOffer(topPicks[0].bestOffer, topPicks[0].place)
        : photoForPlace(topPicks[0].place)
      ).src
    : '/karachi-photos/burger.jpg';

  function handleTileClick(value) {
    if (value === 'saved' && savedCardIds.length === 0) {
      onOpenScan?.();
      return;
    }
    setSelectedTile(value);
    setLimit(24);
  }

  return (
    <section className="sd-feed" aria-label="Dealicious Karachi dining offers">
      <div className="sd-feed-inner">
        <header className="sd-feed-topbar">
          <div className="sd-feed-topbar-left">
            <div className="brand-lockup sd-feed-brand">
              <BrandLogo />
            </div>
            <button
              type="button"
              className="sd-loc-trigger"
              disabled={locating}
              onClick={onLocate}
            >
              <span className="sd-loc-pin" aria-hidden="true">
                <MapPin size={15} strokeWidth={2} />
              </span>
              <span>{locationLabel}</span>
              <ChevronDown size={15} strokeWidth={1.8} className="sd-loc-chevron" aria-hidden="true" />
            </button>
          </div>

          <div className="sd-topbar-actions">
            {savedCardIds.length > 0 && (
              <button
                type="button"
                className="sd-card-count-pill"
                onClick={onOpenCards}
                aria-label={`${savedCardIds.length} saved cards`}
              >
                <CreditCard size={15} strokeWidth={1.8} aria-hidden="true" />
                <span>{savedCardIds.length}</span>
              </button>
            )}
            <button
              type="button"
              className="sd-circle-action"
              aria-label="Scan bank cards"
              onClick={onOpenScan}
            >
              <Camera size={18} strokeWidth={1.8} aria-hidden="true" />
              {savedCardIds.length === 0 && <span className="sd-circle-dot" aria-hidden="true" />}
            </button>
          </div>
        </header>

        <div className="sd-search-pill">
          <Search size={18} strokeWidth={1.8} aria-hidden="true" />
          <input
            type="search"
            value={term}
            onChange={(e) => {
              setTerm(e.target.value);
              setLimit(24);
            }}
            placeholder="Search Dealicious restaurants, areas, or banks"
            aria-label="Search nearby Karachi offers"
          />
          <button
            type="button"
            className="sd-search-mic"
            aria-label="Ask dining concierge by voice"
            onClick={onVoiceSearch}
          >
            <Mic size={17} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        {locationStatus && (
          <div className="sd-feed-loc-notice" role="status">
            <span>{locationStatus}</span>
          </div>
        )}

        <div className="sd-promo-banner">
          <div className="sd-promo-copy">
            <span className="sd-promo-eyebrow">
              {savedCardIds.length > 0
                ? `${feed.stats.matchedPlacesCount} matched deals`
                : 'Karachi dining savings'}
            </span>
            <h1>{heroTitle}</h1>
            <p>{heroSub}</p>
            <div className="sd-promo-actions">
              <button
                type="button"
                className="sd-promo-cta"
                onClick={savedCardIds.length > 0 ? onVoiceSearch : onOpenScan}
              >
                {savedCardIds.length > 0 ? (
                  <>
                    <MessageSquare size={14} strokeWidth={2} aria-hidden="true" />
                    <span>Ask concierge</span>
                  </>
                ) : (
                  <>
                    <Camera size={14} strokeWidth={2} aria-hidden="true" />
                    <span>Scan cards</span>
                  </>
                )}
              </button>
              <button
                type="button"
                className="sd-promo-ghost"
                onClick={savedCardIds.length > 0 ? onOpenScan : onOpenCards}
              >
                <span>{savedCardIds.length > 0 ? 'Add photo' : 'Pick cards'}</span>
              </button>
            </div>
          </div>

          <div className="sd-promo-visual" aria-hidden="true">
            <img src={heroPhoto} alt="" />
            <span className="sd-promo-visual-tag">
              Up to {feed.stats.topDiscount || 50}% off
            </span>
          </div>
        </div>

        <div className="sd-cat-strip" role="group" aria-label="Dining categories">
          {CATEGORY_TILES.map((tile) => {
            const pressed = selectedTile === tile.value;
            return (
              <button
                key={tile.value}
                type="button"
                className="sd-cat-tile"
                aria-pressed={pressed}
                onClick={() => handleTileClick(tile.value)}
              >
                <span className="sd-cat-box">
                  {tile.photo ? (
                    <img src={tile.photo} alt="" />
                  ) : (
                    <CreditCard size={26} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </span>
                <span>{tile.label}</span>
              </button>
            );
          })}
        </div>

        {topPicks.length > 0 && !term.trim() && (
          <>
            <div className="sd-section-head">
              <h2>Top picks near you</h2>
              <button type="button" className="sd-see-all" onClick={onOpenMap}>
                See map
              </button>
            </div>

            <div className="sd-picks-rail">
              {topPicks.map((item) => {
                const { place, distance, bestOffer, matchesUserCard, matchedCardNames } = item;
                const photo =
                  bestOffer && !bestOffer.cardIds?.length
                    ? photoForOffer(bestOffer, place)
                    : photoForPlace(place);
                const cardCaption = matchesUserCard
                  ? matchedCardNames[0] || bestOffer.issuer || 'Matches your card'
                  : bestOffer.issuer || 'Bank card deal';

                return (
                  <article key={`pick-${place.id}`} className="sd-pick-card">
                    <div className="sd-pick-media">
                      <img src={photo.src} alt={photo.alt} loading="lazy" />
                      <span className="sd-pick-dist-pill">
                        <MapPin size={12} strokeWidth={2} aria-hidden="true" />
                        {distance.toFixed(1)} km
                      </span>
                      <button
                        type="button"
                        className="sd-pick-ask-fab"
                        aria-label={`Ask concierge about ${place.name}`}
                        onClick={() => onAskPlace(place)}
                      >
                        <MessageSquare size={15} strokeWidth={1.85} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="sd-pick-body">
                      <button
                        type="button"
                        className="sd-pick-title-btn"
                        onClick={() => onOpenPlace(place.id)}
                      >
                        {place.name}
                      </button>
                      <div className="sd-pick-meta-row">
                        <span className="sd-pick-area">
                          {place.area || foodLabels[place.category]}
                        </span>
                        {place.rating ? (
                          <span className="sd-pick-rating">
                            <Star size={12} strokeWidth={2} aria-hidden="true" />
                            {Number(place.rating).toFixed(1)}
                          </span>
                        ) : null}
                      </div>
                      <div className="sd-pick-footer">
                        <span className="sd-pick-card-label">{cardCaption}</span>
                        <span className="sd-pick-price-pill">{discountLabel(bestOffer)}</span>
                      </div>
                      <div className="sd-pick-credit">
                        <PhotoCredit photo={photo} />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}

        <div className="sd-section-head">
          <h2>Choose your offer</h2>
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

        {feed.items.length > 0 ? (
          <div className="sd-ticket-grid">
            {feed.items.map((item) => {
              const { place, distance, bestOffer, matchesUserCard } = item;
              const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`;
              const stubText = bestOffer.rate ? `${bestOffer.rate}% OFF` : 'OFFER';
              const eligibleCards = (bestOffer.cardIds ?? []).map((id) => cardById.get(id)).filter(Boolean);
              const featuredCard = eligibleCards.find((card) => savedCardSet.has(card.id)) ?? eligibleCards[0];
              const cardText = featuredCard
                ? `${featuredCard.bank} ${featuredCard.name}`
                : bestOffer.issuer || 'Merchant offer';
              const extraCards = Math.max(0, eligibleCards.length - 1);

              return (
                <article key={place.id} className="sd-ticket">
                  <div
                    className={`sd-ticket-stub ${matchesUserCard ? '' : 'sd-ticket-stub--other'}`}
                    aria-hidden="true"
                  >
                    <span className="sd-ticket-stub-text">{stubText}</span>
                  </div>

                  <div className="sd-ticket-body">
                    <h3 className="sd-ticket-title">
                      {discountLabel(bestOffer)} at {place.name}
                    </h3>
                    <p className="sd-ticket-sub">
                      {distance.toFixed(1)} km · {place.area || foodLabels[place.category]}
                      {bestOffer.cap ? ` · Cap Rs. ${Number(bestOffer.cap).toLocaleString('en-PK')}` : ''}
                      {bestOffer.days ? ` · ${bestOffer.days}` : ''}
                    </p>
                    <div className="sd-ticket-card-row">
                      {featuredCard ? (
                        <CardArtwork card={featuredCard} className="sd-ticket-card-art" />
                      ) : (
                        <CreditCard size={13} strokeWidth={1.8} aria-hidden="true" />
                      )}
                      <span className="sd-ticket-card-pill">
                        {matchesUserCard ? `Your ${cardText}` : cardText}
                        {extraCards > 0 ? ` · +${extraCards} more` : ''}
                      </span>
                    </div>

                    <div className="sd-ticket-actions">
                      <button
                        type="button"
                        className="sd-ticket-link sd-ticket-link--primary"
                        onClick={() => onOpenPlace(place.id)}
                      >
                        <MapPin size={13} strokeWidth={1.8} aria-hidden="true" />
                        <span>Details</span>
                      </button>
                      <button
                        type="button"
                        className="sd-ticket-link"
                        onClick={() => onAskPlace(place)}
                      >
                        <MessageSquare size={13} strokeWidth={1.8} aria-hidden="true" />
                        <span>Ask AI</span>
                      </button>
                      <a
                        className="sd-ticket-link"
                        href={directionsUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Navigation size={13} strokeWidth={1.8} aria-hidden="true" />
                        <span>Directions</span>
                      </a>
                    </div>
                  </div>

                  <div className="sd-ticket-right">
                    <button
                      type="button"
                      className="sd-ticket-go"
                      aria-label={`Open ${place.name} offers`}
                      onClick={() => onOpenPlace(place.id)}
                    >
                      <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="sd-feed-empty">
            <p>No active offers match these filters right now.</p>
            <div className="actions">
              {(term || selectedTile !== 'all') && (
                <button
                  type="button"
                  className="button outline small"
                  onClick={() => {
                    setTerm('');
                    setSelectedTile('all');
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
