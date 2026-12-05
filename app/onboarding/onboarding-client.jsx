'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { brandName } from '../../src/dealicious-brand.js';
import BrandLogo from '../components/brand-logo.jsx';
import CardOnboarding from '../components/card-onboarding.jsx';

const cardStorage = 'smart-dining.karachi.cards.v1';

export default function OnboardingClient({ cards, initialSaved = [] }) {
  const router = useRouter();
  const [savedCardIds, setSavedCardIds] = useState(initialSaved);

  useEffect(() => {
    const valid = new Set(cards.map((c) => c.id));
    let local = [];
    try {
      const parsed = JSON.parse(localStorage.getItem(cardStorage) ?? '[]');
      if (Array.isArray(parsed)) local = parsed.filter((id) => valid.has(id));
    } catch {}
    const merged = [...new Set([...initialSaved, ...local])].filter((id) => valid.has(id));
    if (merged.length) setSavedCardIds(merged);
  }, [cards, initialSaved]);

  function handleCardsSaved(nextIds) {
    setSavedCardIds(nextIds);
    try {
      localStorage.setItem(cardStorage, JSON.stringify(nextIds));
    } catch {}
  }

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--paper)' }}>
      <header className="site-header">
        <div className="wrap topbar">
          <Link href="/" className="brand-lockup" aria-label={`${brandName} home`}>
            <BrandLogo decorative />
          </Link>
          <nav aria-label="Primary">
            <Link href="/">Nearby offers</Link>
            <Link href="/assistant">Concierge</Link>
          </nav>
        </div>
      </header>
      <CardOnboarding
        cards={cards}
        savedCardIds={savedCardIds}
        mode="page"
        onCardsSaved={handleCardsSaved}
        onComplete={() => router.push('/')}
      />
    </div>
  );
}
