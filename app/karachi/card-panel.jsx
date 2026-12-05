'use client';

import { ArrowUpRight, Award, Camera, Check, ShieldCheck } from 'lucide-react';
import { Button, Checkbox, Input } from 'glisse';
import { useState } from 'react';
import { issuerArtworkPage } from '../../src/card-artwork.js';
import { CardArtwork } from './card-artwork.jsx';

export function MapCardPanel({
  cards,
  selected,
  matchedVenuesCount = 0,
  topDiscount = 0,
  onToggle,
  onClear,
  onShowOffers,
  onOpenScan,
}) {
  const [query, setQuery] = useState('');
  const words = query.trim().toLowerCase().split(/\s+/);
  const results = cards.filter((card) => words.every((word) => `${card.bank} ${card.name}`.toLowerCase().includes(word)));
  const banks = new Map();
  for (const card of results) {
    if (!banks.has(card.bank)) banks.set(card.bank, []);
    banks.get(card.bank).push(card);
  }

  const count = selected.length;
  const tierName = count >= 4 ? 'Max saver' : count >= 2 ? 'Dining explorer' : count === 1 ? 'Starter tier' : 'No cards yet';
  const progressPct = Math.min(100, Math.max(count === 0 ? 12 : 24, Math.round((count / 4) * 100)));

  return (
    <section className="map-card-panel" aria-labelledby="map-cards-title">
      <div className="sd-wallet-hero">
        <div className="sd-wallet-hero-top">
          <div>
            <h2 id="map-cards-title" className="sd-wallet-count">
              <Award size={22} strokeWidth={2} aria-hidden="true" />
              <span>{matchedVenuesCount} deals</span>
            </h2>
            <p className="sd-wallet-tier">{tierName}</p>
          </div>
          {onOpenScan && (
            <button type="button" className="button small" onClick={onOpenScan}>
              <Camera size={15} strokeWidth={1.9} aria-hidden="true" />
              <span>Scan cards</span>
            </button>
          )}
        </div>

        <div className="sd-wallet-progress" aria-label="Wallet coverage tier">
          <div className="sd-wallet-track">
            <span className="sd-wallet-fill" style={{ width: `${progressPct}%` }}>
              {count} {count === 1 ? 'card' : 'cards'}
            </span>
          </div>
          <div className="sd-wallet-milestones">
            <span>Starter</span>
            <span>Explorer</span>
            <span>Max saver</span>
          </div>
        </div>

        <dl className="sd-wallet-summary">
          <div>
            <dt>Saved cards</dt>
            <dd>{count}</dd>
          </div>
          <div>
            <dt>Matching Karachi venues</dt>
            <dd>{matchedVenuesCount}</dd>
          </div>
          <div>
            <dt>Top nearby discount</dt>
            <dd>{topDiscount > 0 ? `${topDiscount}% off` : 'Add a card'}</dd>
          </div>
        </dl>
      </div>

      <Input
        aria-label="Search banks or card products"
        placeholder="Search banks or card products"
        value={query}
        onValueChange={setQuery}
        clearable
      />

      <div className="map-card-actions">
        <Button variant="filled" onClick={onShowOffers}>
          Show offers{selected.length ? ` · ${selected.length} selected` : ''}
        </Button>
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
                    <a
                      className="map-issuer-link"
                      href={issuer}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`View ${card.bank} ${card.name} artwork on the issuer site`}
                    >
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

      <p className="map-card-privacy">
        <ShieldCheck size={16} strokeWidth={1.8} aria-hidden="true" /> Only bank and card product names are saved to your profile.
      </p>
    </section>
  );
}
