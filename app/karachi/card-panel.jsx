'use client';

import { CreditCard, ShieldCheck } from 'lucide-react';
import { Button, Checkbox, Input } from 'glisse';
import { useState } from 'react';

export function MapCardPanel({ cards, selected, onToggle, onClear, onShowOffers }) {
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
      <p className="map-secondary">Select a bank and card product to see matching offers on the map.</p>
      <Input aria-label="Search banks or card products" placeholder="Search banks or card products" value={query} onValueChange={setQuery} clearable />
      <div className="map-card-actions">
        <Button variant="filled" onClick={onShowOffers}>Show offers{selected.length ? ` · ${selected.length} selected` : ''}</Button>
        {selected.length > 0 && <Button onClick={onClear}>Clear cards</Button>}
      </div>
      <div className="map-card-options">
        {[...banks].map(([bank, products]) => (
          <fieldset className="map-bank-group" key={bank}>
            <legend>{bank}</legend>
            {products.map((card) => (
              <label key={card.id} className="map-card-choice">
                <span className="map-card-art"><CreditCard size={19} aria-hidden="true" /></span>
                <strong>{card.name}</strong>
                <Checkbox aria-label={`${card.bank} ${card.name}`} checked={selected.includes(card.id)} onCheckedChange={(checked) => onToggle(card.id, checked)} />
              </label>
            ))}
          </fieldset>
        ))}
        {!results.length && <p className="map-empty">No card products match your search.</p>}
      </div>
      <p className="map-card-privacy"><ShieldCheck size={16} aria-hidden="true" /> Card products are saved on this device.</p>
    </section>
  );
}
