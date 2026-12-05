'use client';

import { ArrowUpRight, Camera, Check, ShieldCheck } from 'lucide-react';
import { Button, Checkbox, Input } from 'glisse';
import { useState } from 'react';
import { issuerArtworkPage } from '../../src/card-artwork.js';
import { CardArtwork } from './card-artwork.jsx';

export function MapCardPanel({ cards, selected, onToggle, onClear, onShowOffers, onOpenScan }) {
  const [query, setQuery] = useState('');
  const words = query.trim().toLowerCase().split(/\s+/);
  const results = cards.filter((card) => words.every((word) => `${card.bank} ${card.name}`.toLowerCase().includes(word)));
  const banks = new Map();
  for (const card of results) {
    if (!banks.has(card.bank)) banks.set(card.bank, []);
    banks.get(card.bank).push(card);
  }
  return (
    <section className="map-card-panel" aria-labelledby="map-cards-title">
      <div className="map-card-title"><h2 id="map-cards-title">My cards</h2><span aria-live="polite">{selected.length} saved</span></div>
      <p className="map-secondary">Scan a photo of your cards or pick your bank products below to rank nearby offers.</p>
      {onOpenScan && (
        <div className="map-card-scan-cta">
          <button type="button" className="button small" onClick={onOpenScan}>
            <Camera size={16} strokeWidth={1.65} aria-hidden="true" />
            <span>Scan card photo</span>
          </button>
          <span className="map-secondary">Detects bank and tier automatically</span>
        </div>
      )}
      <Input aria-label="Search banks or card products" placeholder="Search banks or card products" value={query} onValueChange={setQuery} clearable />
      <div className="map-card-actions">
        <Button variant="filled" onClick={onShowOffers}>Show offers{selected.length ? ` · ${selected.length} selected` : ''}</Button>
        {selected.length > 0 && <Button onClick={onClear}>Clear cards</Button>}
      </div>
      <div className="map-card-options">
        {[...banks].map(([bank, products]) => (
          <fieldset className="map-bank-group" key={bank}>
            <legend>{bank}</legend>
            {products.map((card) => {
              const issuer = issuerArtworkPage(card);
              const saved = selected.includes(card.id);
              return (
                <div key={card.id} className="map-card-entry">
                  <label className="map-card-choice">
                    <CardArtwork card={card} />
                    <span className="map-card-name">
                      <strong>{card.name}</strong>
                      {saved && <span className="offer-status is-saved" aria-hidden="true"><Check size={13} /> Saved</span>}
                    </span>
                    <Checkbox aria-label={`${card.bank} ${card.name}`} checked={saved} onCheckedChange={(checked) => onToggle(card.id, checked)} />
                  </label>
                  {issuer && (
                    <a className="map-issuer-link" href={issuer} target="_blank" rel="noreferrer" aria-label={`View ${card.bank} ${card.name} artwork on the issuer site`}>
                      Issuer page <ArrowUpRight size={12} aria-hidden="true" />
                    </a>
                  )}
                </div>
              );
            })}
          </fieldset>
        ))}
        {!results.length && <p className="map-empty">No card products match your search.</p>}
      </div>
      <p className="map-card-privacy"><ShieldCheck size={16} strokeWidth={1.65} aria-hidden="true" /> Only bank and card product names are saved to your profile.</p>
    </section>
  );
}
