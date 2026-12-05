'use client';

import { CreditCard } from 'lucide-react';
import { cardArtworkPath } from '../../src/card-artwork.js';
import './card-artwork.css';

export function CardArtwork({ card, className = '' }) {
  const path = cardArtworkPath(card.id);
  return (
    <span className={`card-artwork ${className}`} aria-hidden="true">
      <CreditCard size={19} />
      {path && <img src={path} alt="" width={320} height={200} loading="lazy" decoding="async" onError={(event) => { event.currentTarget.hidden = true; }} />}
    </span>
  );
}
