'use server';

import { redirect } from 'next/navigation';
import { rows } from '../../src/db.js';
import { paisa, today, validDay } from '../../src/display.js';
import { requireAccount } from '../../src/session.js';

export async function setFavorite(form) {
  const account = await requireAccount('diner');
  const restaurantId = String(form.get('restaurant') ?? '');
  if (!/^[a-z0-9-]{1,80}$/.test(restaurantId)) redirect('/savings');
  if (form.get('saved') === '1') {
    await rows('DELETE FROM favorites WHERE account_id = $1 AND restaurant_id = $2', [account.id, restaurantId]);
  } else {
    await rows(
      `INSERT INTO favorites (account_id,restaurant_id) SELECT $1,id FROM restaurants
       WHERE id = $2 AND status = 'published' ON CONFLICT DO NOTHING`, [account.id, restaurantId],
    );
  }
  redirect(form.get('from') === 'savings' ? '/savings' : `/restaurants/${restaurantId}`);
}

export async function recordSaving(form) {
  const account = await requireAccount('diner');
  const restaurantId = String(form.get('restaurant') ?? '');
  const entry = String(form.get('entry') ?? '');
  const amount = paisa(form.get('amount'));
  const date = form.get('date');
  if (!amount || !validDay(date) || date > today() || !/^[0-9a-f-]{36}$/.test(entry)) {
    redirect('/savings?notice=invalid');
  }
  const [saved] = await rows(
    `INSERT INTO savings (id,account_id,restaurant_id,amount,dined_on)
     SELECT $1,$2,id,$3,$4::date FROM restaurants WHERE id = $5 AND status = 'published'
     ON CONFLICT (id) DO NOTHING RETURNING id`, [entry, account.id, amount, date, restaurantId],
  );
  redirect(saved ? '/savings?notice=saved' : '/savings?notice=unavailable');
}

export async function deleteSaving(form) {
  const account = await requireAccount('diner');
  await rows('DELETE FROM savings WHERE id = $1 AND account_id = $2', [String(form.get('entry') ?? ''), account.id]);
  redirect('/savings');
}
