'use client';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import { setWorkerUrl } from 'maplibre-gl';
import 'leaflet/dist/leaflet.css';
import 'maplibre-gl/dist/maplibre-gl.css';
import { karachiCenter } from '../../src/karachi-map.js';
import { groupMapRows } from '../../src/map-clusters.js';

const basemap = 'https://tiles.openfreemap.org/styles/liberty';
setWorkerUrl('/map-assets/maplibre-worker.mjs');
const pinShape = '<svg viewBox="0 0 28 36" aria-hidden="true"><path d="M14 1.5C7.1 1.5 1.5 7.1 1.5 14c0 8.1 8.3 16.3 12.5 20.5 4.2-4.2 12.5-12.4 12.5-20.5C26.5 7.1 20.9 1.5 14 1.5Z" fill="currentColor" stroke="white" stroke-width="2"/><circle cx="14" cy="14" r="3.8" fill="white"/></svg>';

function placeIcon(place, offers, active, zoom) {
  const rate = Math.max(0, ...offers.map(({ rate }) => Number.isFinite(rate) ? rate : 0));
  const size = zoom < 15 && !active ? [23, 30] : [28, 36];
  const badge = rate && (active || zoom >= 15) ? `<span class="map-pin-rate">${rate}%</span>` : '';
  const category = place.category === 'cafe' ? 'cafe' : place.category === 'fast_food' ? 'fast-food' : 'restaurant';
  return L.divIcon({
    className: `karachi-pin ${category}${offers.length ? ' deal' : ''}${active ? ' active' : ''}`,
    html: pinShape + badge,
    iconSize: size,
    iconAnchor: [size[0] / 2, size[1] - 1],
  });
}

export default function MapCanvas({ spatialIndex, activeId, position, focus, onView, onPlace, onCluster, onReady }) {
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
      const instance = map.current;
      const bounds = instance.getBounds().pad(0.12);
      const limits = [bounds.getSouth(), bounds.getWest(), bounds.getNorth(), bounds.getEast()];
      const nearby = spatialIndex.within(limits);
      const activeRow = spatialIndex.get(activeId);
      if (activeRow && !nearby.includes(activeRow)) nearby.push(activeRow);
      const zoom = instance.getZoom();
      const cellSize = zoom < 14 ? 54 : zoom < 17 ? 42 : 34;
      const groups = groupMapRows(nearby, ({ lat, lon }) => instance.project([lat, lon], zoom), cellSize, activeId);
      layers.current.clearLayers();
      for (const group of groups) {
        const count = group.rows.length;
        if (count > 1) {
          const label = `${count} places`;
          const marker = L.marker([group.lat, group.lon], {
            title: label,
            icon: L.divIcon({
              className: `map-pin-cluster${group.hasOffer ? ' has-offer' : ''}`,
              html: String(count),
              iconSize: [33, 33],
            }),
            zIndexOffset: 150,
          }).on('click', () => {
            const first = group.rows[0].place;
            const overlapping = group.rows.every(({ place }) => place.lat === first.lat && place.lon === first.lon);
            if (zoom >= instance.getMaxZoom() || overlapping) {
              onCluster(group.rows.map(({ place }) => place.id));
            } else {
              instance.setView([group.lat, group.lon], Math.min(zoom + 2, instance.getMaxZoom()));
            }
          }).addTo(layers.current);
          marker.getElement()?.setAttribute('aria-label', label);
          continue;
        }
        const { place, offers } = group.rows[0];
        const active = place.id === activeId;
        const marker = L.marker([place.lat, place.lon], {
          title: place.name,
          icon: placeIcon(place, offers, active, zoom),
          zIndexOffset: active ? 2000 : offers.length ? 1000 : 0,
        }).on('click', () => onPlace(place.id)).addTo(layers.current);
        marker.getElement()?.setAttribute('aria-label', place.name);
      }
    };
    draw.current();
  }, [spatialIndex, activeId, onPlace, onCluster]);

  useEffect(() => {
    if (!map.current || !focus) return;
    map.current.setView([focus.lat, focus.lon], focus.zoom ?? Math.max(14, map.current.getZoom()));
    if (!focus.zoom) {
      map.current.panBy([0, Math.round(map.current.getSize().y * 0.24)], { animate: false });
    }
  }, [focus]);

  useEffect(() => {
    if (current.current) current.current.remove();
    current.current = null;
    if (!map.current || !position) return;
    const coordinates = [position.lat, position.lon];
    const pointer = L.circleMarker(coordinates, {
      radius: 8, fillColor: position.manual ? '#534198' : '#285cf4', fillOpacity: 1, weight: 3, color: 'white', interactive: false,
    });
    const group = L.layerGroup([pointer]);
    if (position.accuracy > 25) {
      L.circle(coordinates, {
        radius: position.accuracy, color: '#285cf4', opacity: 0.35, fillOpacity: 0.1, weight: 1, interactive: false,
      }).addTo(group);
    }
    current.current = group.addTo(map.current);
  }, [position]);

  return <>
    <div ref={node} className="karachi-map-canvas" role="region" aria-label="Interactive map of Karachi" />
    {mapUnavailable && <p className="map-basemap-notice" role="status">Map streets are unavailable. Place pins and search still work.</p>}
  </>;
}
