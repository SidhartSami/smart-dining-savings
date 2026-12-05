'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Camera } from 'lucide-react';
import { brandName } from '../../src/dealicious-brand.js';
import BrandLogo from '../components/brand-logo.jsx';
import DiningChatbot from '../components/dining-chatbot.jsx';

const cardStorage = 'smart-dining.karachi.cards.v1';

export default function AssistantClient({ cards, initialSaved = [], date }) {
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

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', background: 'var(--paper)' }}>
      <header className="site-header">
        <div className="wrap topbar">
          <Link href="/" className="brand-lockup" aria-label={`${brandName} home`}>
            <BrandLogo decorative />
          </Link>
          <nav aria-label="Primary">
            <Link href="/">Nearby offers</Link>
            <Link href="/?tab=map">Map</Link>
            <Link href="/onboarding" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Camera size={15} strokeWidth={1.65} aria-hidden="true" />
              Scan cards
            </Link>
          </nav>
        </div>
      </header>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <DiningChatbot
          cards={cards}
          savedCardIds={savedCardIds}
          date={date}
          onOpenCards={() => router.push('/onboarding')}
          onOpenPlace={() => router.push('/?tab=map')}
        />
      </div>
    </div>
  );
}
