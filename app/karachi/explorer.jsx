'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, CreditCard, Crosshair, List, Map as MapIcon, Minus, Plus, Search, Tag } from 'lucide-react';
import { Button, Glass, Input, TabBar } from 'glisse';
import { discountLabel, distanceKm, foodLabels, inBounds, karachiBounds, karachiCenter, mapResults, matchingOffers, unpackMapCatalog } from '../../src/karachi-map.js';
import { mapLocationError, readMapLocation } from '../../src/map-location.js';
import { photoForOffer, photoForPlace } from '../../src/karachi-photos.js';
import { brandName } from '../../src/dealicious-brand.js';
import BrandLogo from '../components/brand-logo.jsx';
import { MapCardPanel } from './card-panel.jsx';
import { PlacePanel } from './place-panel.jsx';
import { VenuePhoto } from './venue-photo.jsx';

const MapCanvas = dynamic(() => import('./map-canvas.jsx'), {
  ssr: false,
  loading: () => <div className="karachi-map-canvas map-loading">Loading Karachi map…</div>,
});

const cardStorage = 'smart-dining.karachi.cards.v1';
const filters = [
  ['all', 'All places'], ['offers', 'Card offers'], ['restaurant', 'Restaurants'], ['cafe', 'Cafés'], ['fast_food', 'Fast food'],
];
const navigation = [
  { value: 'map', label: 'Map', icon: <MapIcon /> },
  { value: 'places', label: 'Places', icon: <List /> },
  { value: 'offers', label: 'Offers', icon: <Tag /> },
  { value: 'cards', label: 'My cards', icon: <CreditCard /> },
];

function storedCards(cards) {
  try {
    const saved = JSON.parse(localStorage.getItem(cardStorage) ?? '[]');
    return Array.isArray(saved) ? cards.filter(({ id }) => saved.includes(id)).map(({ id }) => id) : [];
  } catch {
    return [];
  }
}

function PlaceRow({ row, onOpen }) {
  const { place, offers, distance } = row;
  const best = [...offers].sort((a, b) => (b.rate || 0) - (a.rate || 0))[0];
  const photo = best && !best.cardIds.length ? photoForOffer(best, place) : photoForPlace(place);
  return (
    <li>
      <button className="map-place-row" type="button" onClick={() => onOpen(place.id)}>
        <VenuePhoto photo={photo} className="venue-photo-thumb" sizes="48px" decorative />
        <span className="map-place-identity"><strong>{place.name}</strong><span>{distance.toFixed(1)} km · {place.area || foodLabels[place.category]}</span></span>
        {best ? <span className="map-rate">{discountLabel(best)}</span> : <ChevronRight size={16} className="map-row-arrow" aria-hidden="true" />}
      </button>
    </li>
  );
}

export default function KarachiExplorer({ catalog: rawCatalog, date, startTab = 'map' }) {
  const catalog = useMemo(() => unpackMapCatalog(rawCatalog), [rawCatalog]);
  const [tab, setTab] = useState(startTab);
  const [term, setTerm] = useState('');
  const [filter, setFilter] = useState(startTab === 'offers' ? 'offers' : 'all');
  const [selected, setSelected] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [view, setView] = useState({ center: karachiCenter, bounds: karachiBounds });
  const [focus, setFocus] = useState(null);
  const [position, setPosition] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationStatus, setLocationStatus] = useState('');
  const [canUseMapCenter, setCanUseMapCenter] = useState(false);
  const [limit, setLimit] = useState(30);
  const [cluster, setCluster] = useState(null);
  const map = useRef(null);
  const panel = useRef(null);
  const places = useMemo(() => new Map(catalog.places.map((place) => [place.id, place])), [catalog.places]);

  useEffect(() => setSelected(storedCards(catalog.cards)), [catalog.cards]);

  const onReady = useCallback((instance) => { map.current = instance; }, []);
  const setLocation = useCallback((next) => setView(next), []);
  const reference = position || view.center;

  const rows = useMemo(() => mapResults(catalog.places, { term, filter, date, selected, center: reference }),
    [catalog.places, term, filter, date, selected, reference]);
  const listing = cluster ? rows.filter(({ place }) => cluster.has(place.id))
    : term.trim() || filter === 'offers' ? rows : rows.filter(({ place }) => inBounds(place, view.bounds));
  const activePlace = places.get(activeId);
  const activeRow = activePlace && {
    place: activePlace, distance: distanceKm(reference, activePlace), offers: matchingOffers(activePlace, selected, date),
  };

  const openPlace = useCallback((id) => {
    const place = places.get(id);
    if (!place) return;
    setTab((previous) => previous === 'cards' ? 'map' : previous);
    setActiveId(id);
    setFocus({ lat: place.lat, lon: place.lon });
    panel.current?.scrollTo({ top: 0 });
  }, [places]);

  const openCluster = useCallback((ids) => {
    setCluster(new Set(ids));
    setTab('places');
    setActiveId(null);
    setLimit(30);
    panel.current?.scrollTo({ top: 0 });
  }, []);

  function chooseTab(next) {
    setTab(next);
    setActiveId(null);
    setCluster(null);
    setLimit(30);
    if (next === 'offers') setFilter('offers');
    if (next === 'map' || next === 'places') setFilter((value) => value === 'offers' ? 'all' : value);
    panel.current?.scrollTo({ top: 0 });
  }

  function chooseFilter(value) {
    setFilter(value);
    setActiveId(null);
    setCluster(null);
    setLimit(30);
    if (value === 'offers') setTab('offers');
    else if (tab === 'offers' || tab === 'cards') setTab('places');
    panel.current?.scrollTo({ top: 0 });
  }

  function storeCards(ids) {
    setSelected(ids);
    try { localStorage.setItem(cardStorage, JSON.stringify(ids)); } catch {}
  }

  async function locate() {
    setCanUseMapCenter(false);
    if (!window.isSecureContext || !navigator.geolocation) {
      setLocationStatus(window.isSecureContext ? 'This browser doesn’t provide device location.' : 'Use HTTPS or localhost for device location.');
      setCanUseMapCenter(true);
      return;
    }
    setLocationStatus('Finding your location…');
    setLocating(true);
    try {
      const here = await readMapLocation(navigator.geolocation);
      if (!Number.isFinite(here.lat) || !Number.isFinite(here.lon) || !inBounds(here, karachiBounds)) {
        setLocationStatus('Your device location is outside the Karachi dining area.');
        setCanUseMapCenter(true);
        setPosition(null);
        setFocus({ ...karachiCenter, zoom: 12 });
        return;
      }
      chooseTab('map');
      setTerm('');
      setPosition(here);
      setFocus({ ...here, zoom: here.accuracy > 1000 ? 12 : 15 });
      setLocationStatus(here.accuracy > 1000 ? 'Centered on your approximate location.' : 'Centered on your location.');
    } catch (error) {
      setLocationStatus(mapLocationError(error));
      setCanUseMapCenter(true);
    } finally {
      setLocating(false);
    }
  }

  function useMapCenter() {
    const center = inBounds(view.center, karachiBounds) ? view.center : karachiCenter;
    chooseTab('map');
    setTerm('');
    setPosition({ ...center, manual: true });
    setFocus({ ...center, zoom: map.current?.getZoom() ?? 14 });
    setLocationStatus('Using your chosen map center for nearby places.');
    setCanUseMapCenter(false);
  }

  const heading = cluster ? 'Places at this pin' : tab === 'offers' ? 'Card offers' : term.trim() ? 'Search results' : 'Places near here';
  const empty = filter === 'offers' ? 'No sourced offers match these filters. Try different cards or clear your search.' : 'No places match this view. Move the map or change your filters.';

  return (
    <div className={`karachi-explorer ${activeRow ? 'show-detail' : `show-${tab}`}`} data-theme="light">
      <div className="karachi-map-layer" data-glisse-backdrop="">
        <MapCanvas rows={rows} activeId={activeId} position={position} focus={focus} onView={setLocation} onReady={onReady} onPlace={openPlace} onCluster={openCluster} />
      </div>
      <div className="brand-lockup map-brand">
        <BrandLogo variant="mark" decorative />
        <BrandLogo decorative />
      </div>
      <header className="map-top">
        <h1 className="map-sr-only">{brandName} Karachi</h1>
        <Input className="map-search" size="lg" icon={<Search />} value={term} onValueChange={(value) => { setTerm(value); setActiveId(null); setCluster(null); setLimit(30); if (tab === 'cards') setTab('places'); }} placeholder="Search restaurants or areas" aria-label="Search restaurants or neighborhoods" clearable />
      </header>
      <div className="map-filters" role="group" aria-label="Place filters">{filters.map(([value, label]) => (
          <Button type="button" key={value} size="sm" variant={filter === value ? 'filled' : 'glass'} aria-pressed={filter === value} onClick={() => chooseFilter(value)}>{label}</Button>
      ))}</div>
      <div className="map-controls">
        <Button icon={<Crosshair />} aria-label="Use my location" size="lg" loading={locating} onClick={locate} />
        <div className="map-zoom">
          <Button icon={<Plus />} aria-label="Zoom in" size="md" onClick={() => map.current?.zoomIn()} />
          <Button icon={<Minus />} aria-label="Zoom out" size="md" onClick={() => map.current?.zoomOut()} />
        </div>
      </div>
      {locationStatus && <Glass className="map-location-status">
        <span role="status">{locationStatus}</span>
        {canUseMapCenter && <Button size="sm" onClick={useMapCenter}>Use map center</Button>}
      </Glass>}
      <Glass className="map-panel" variant="regular">
        {tab === 'cards' || activeRow
          ? <div className="map-panel-scroll" ref={panel}>
              {tab === 'cards' ? <MapCardPanel cards={catalog.cards} selected={selected} onToggle={(id, checked) => storeCards(checked ? [...selected, id] : selected.filter((item) => item !== id))} onClear={() => storeCards([])} onShowOffers={() => chooseTab('offers')} />
                : <PlacePanel row={activeRow} cards={catalog.cards} selected={selected} onClose={() => setActiveId(null)} onCards={() => chooseTab('cards')} />}
            </div>
          : <section className="map-browse" aria-labelledby="map-places-title">
              <div className="map-panel-heading"><div><h2 id="map-places-title">{heading}</h2><p className="map-secondary">{listing.length} {listing.length === 1 ? 'place' : 'places'}{filter === 'offers' && selected.length ? ' matching your cards' : ''}</p></div>
                {cluster ? <Button size="sm" onClick={() => setCluster(null)}>Show nearby</Button>
                  : tab === 'map' && <Button size="sm" onClick={() => chooseTab('places')}>View list</Button>}</div>
              <div className="map-panel-scroll" ref={panel}>
                {listing.length ? <ul className="map-place-list">{listing.slice(0, limit).map((row) => <PlaceRow key={row.place.id} row={row} onOpen={openPlace} />)}</ul> : <p className="map-empty">{empty}</p>}
                {listing.length > limit && <Button onClick={() => setLimit(limit + 30)}>Show more places</Button>}
              </div>
            </section>}
      </Glass>
      <nav className="map-bottom" aria-label="Dining navigation"><TabBar items={navigation} value={tab} onValueChange={chooseTab} /></nav>
      <div className="map-credits"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a><span> · </span><a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a><span> · </span><a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a></div>
    </div>
  );
}
