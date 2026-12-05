'use server';

import { redirect } from 'next/navigation';
import { database } from '../../src/db.js';
import { requireAccount } from '../../src/session.js';

export async function saveCards(form) {
  const account = await requireAccount('diner');
  const selected = [...new Set(form.getAll('card'))];
  const city = String(form.get('city') ?? '').trim().slice(0, 90);
  const cuisine = String(form.get('cuisine') ?? '').trim().slice(0, 90);
  if (selected.length > 30 || selected.some((id) => typeof id !== 'string' || id.length > 80)) {
    redirect('/cards?notice=invalid');
  }
  const db = await database();
  const saved = await db.transaction(async (tx) => {
    await tx.query('SELECT id FROM accounts WHERE id = $1 FOR UPDATE', [account.id]);
    const { rows: cards } = await tx.query('SELECT id FROM card_products WHERE active AND id = ANY($1::text[])', [selected]);
    if (cards.length !== selected.length) return false;
    await tx.query('DELETE FROM saved_cards WHERE account_id = $1', [account.id]);
    await tx.query('INSERT INTO saved_cards (account_id,card_id) SELECT $1,unnest($2::text[])', [account.id, selected]);
    await tx.query(
      `INSERT INTO preferences (account_id,city,cuisine) VALUES ($1,$2,$3)
       ON CONFLICT (account_id) DO UPDATE SET city = EXCLUDED.city, cuisine = EXCLUDED.cuisine`,
      [account.id, city, cuisine],
    );
    return true;
  });
  redirect(saved ? '/cards?notice=saved' : '/cards?notice=invalid');
}
