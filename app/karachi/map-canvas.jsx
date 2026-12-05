'use client';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import { setWorkerUrl } from 'maplibre-gl';
import 'leaflet/dist/leaflet.css';
import 'maplibre-gl/dist/maplibre-gl.css';
import { inBounds, karachiCenter } from '../../src/karachi-map.js';

const basemap = 'https://tiles.openfreemap.org/styles/liberty';
setWorkerUrl('/map-assets/maplibre-worker.mjs');
const fork = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 3v5a3 3 0 0 0 6 0V3M7 3v18M19 21V3c-4 2-5 5-5 9h5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export default function MapCanvas({ rows, activeId, position, focus, onView, onPlace, onReady }) {
  const node = useRef(null);
  const map = useRef(null);
  const layers = useRef(null);
  const current = useRef(null);
  const draw = useRef(null);
  const [mapUnavailable, setMapUnavailable] = useState(false);

  useEffect(() => {
    const instance = L.map(node.current, { zoomControl: false, attributionControl: false, minZoom: 10, maxZoom: 19 })
      .setView([karachiCenter.lat, karachiCenter.lon], 12);
    map.current = instance;
    try {
      const background = maplibreGL({ style: basemap }).addTo(instance).getMaplibreMap();
      background.once('load', () => setMapUnavailable(false));
      background.on('error', () => {
        if (!background.isStyleLoaded()) setMapUnavailable(true);
      });
    } catch {
      setMapUnavailable(true);
    }
    layers.current = L.layerGroup().addTo(instance);
    const update = () => {
      const bounds = instance.getBounds();
      const { lat, lng } = instance.getCenter();
      onView({ center: { lat, lon: lng }, bounds: [bounds.getSouth(), bounds.getWest(), bounds.getNorth(), bounds.getEast()] });
      draw.current?.();
    };
    const observer = new ResizeObserver(() => instance.invalidateSize({ debounceMoveend: true }));
    observer.observe(node.current);
    instance.on('moveend', update);
    update();
    onReady(instance);
    return () => {
      observer.disconnect();
      instance.remove();
      map.current = null;
      current.current = null;
      layers.current = null;
      onReady(null);
    };
  }, [onReady, onView]);

  useEffect(() => {
    draw.current = () => {
      if (!map.current || !layers.current) return;
      const bounds = map.current.getBounds().pad(0.08);
      const limits = [bounds.getSouth(), bounds.getWest(), bounds.getNorth(), bounds.getEast()];
      const nearby = rows.filter(({ place }) => inBounds(place, limits) || place.id === activeId);
      const priority = nearby.filter(({ place, offers }) => place.id === activeId || offers.length);
      const normal = nearby.filter(({ place, offers }) => place.id !== activeId && !offers.length);
      layers.current.clearLayers();
      const atCityZoom = map.current.getZoom() <= 12;
      const cellSize = atCityZoom ? 39 : 32;
      const usedCells = new Set();
      const rendered = [...priority, ...normal].filter(({ place, offers }) => {
        const { x, y } = map.current.latLngToContainerPoint([place.lat, place.lon]);
        const cell = `${Math.floor(x / cellSize)}:${Math.floor(y / cellSize)}`;
        const occupied = usedCells.has(cell);
        usedCells.add(cell);
        return place.id === activeId || offers.length || !occupied;
      }).slice(0, atCityZoom ? 90 : 145);
      for (const { place, offers } of rendered) {
        const active = place.id === activeId;
        const tier = active ? 'active' : offers.length ? 'deal' : atCityZoom ? 'dot' : 'standard';
        const rate = Math.max(0, ...offers.map((offer) => offer.rate || 0));
        const content = tier === 'dot' ? '<span></span>' : rate ? `${rate}%` : fork;
        const size = tier === 'dot' ? 16 : 34;
        const marker = L.marker([place.lat, place.lon], {
          title: place.name,
          icon: L.divIcon({ className: `karachi-pin ${tier}`, html: content, iconSize: [size, size], iconAnchor: [size / 2, size / 2] }),
          zIndexOffset: active ? 2000 : offers.length ? 1000 : 0,
        }).on('click', () => onPlace(place.id)).addTo(layers.current);
        marker.getElement()?.setAttribute('aria-label', place.name);
      }
    };
    draw.current();
  }, [rows, activeId, onPlace]);

  useEffect(() => {
    if (!map.current || !focus) return;
    map.current.setView([focus.lat, focus.lon], focus.zoom ?? Math.max(14, map.current.getZoom()));
    if (!focus.zoom && matchMedia('(max-width: 759px)').matches) {
      map.current.panBy([0, Math.min(155, map.current.getSize().y * 0.21)], { animate: false });
    }
  }, [focus]);

  useEffect(() => {
    if (!map.current || !position) return;
    if (current.current) current.current.remove();
    current.current = L.circleMarker([position.lat, position.lon], {
      radius: 8, fillColor: '#285cf4', fillOpacity: 1, weight: 3, color: 'white', interactive: false,
    }).addTo(map.current);
  }, [position]);

  return <>
    <div ref={node} className="karachi-map-canvas" role="region" aria-label="Interactive map of Karachi" />
    {mapUnavailable && <p className="map-basemap-notice" role="status">Map streets are unavailable. Place pins and search still work.</p>}
  </>;
}
