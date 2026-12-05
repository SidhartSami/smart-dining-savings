'use server';

import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { rows } from '../../src/db.js';
import { requireAccount } from '../../src/session.js';

const review = z.object({
  kind: z.enum(['restaurant', 'offer']),
  id: z.string().regex(/^[a-z0-9-]{1,80}$/),
  revision: z.string().regex(/^\d{1,8}$/).transform(Number),
  decision: z.enum(['published', 'hidden']),
});

export async function reviewItem(form) {
  await requireAccount('admin');
  const parsed = review.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect('/admin?notice=invalid');
  const { kind, id, revision, decision } = parsed.data;
  const statement = kind === 'restaurant'
    ? 'UPDATE restaurants SET status=$1,revision=revision+1 WHERE id=$2 AND revision=$3 RETURNING id'
    : `UPDATE offers SET status=$1,revision=revision+1,
       verified_at=CASE WHEN $1='published' THEN now() ELSE verified_at END
       WHERE id=$2 AND revision=$3 AND ($1='hidden' OR (
         ends_on >= (now() AT TIME ZONE 'Asia/Karachi')::date
         AND EXISTS (SELECT 1 FROM restaurants WHERE id=restaurant_id AND status='published')
         AND EXISTS (SELECT 1 FROM card_products WHERE id=card_id AND active)
       )) RETURNING id`;
  const [updated] = await rows(statement, [decision, id, revision]);
  redirect(updated ? '/admin?notice=updated' : '/admin?notice=unavailable');
}

export async function addCard(form) {
  await requireAccount('admin');
  const name = z.string().trim().min(2).max(90);
  const parsed = z.object({ bank: name, name }).safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect('/admin?notice=invalid');
  const { bank, name: label } = parsed.data;
  const [card] = await rows(
    'INSERT INTO card_products (id,bank,name) VALUES ($1,$2,$3) ON CONFLICT (bank,name) DO NOTHING RETURNING id',
    [randomUUID(), bank, label],
  );
  redirect(card ? '/admin?notice=updated' : '/admin?notice=duplicate');
}

export async function toggleCard(form) {
  await requireAccount('admin');
  const id = form.get('id');
  const active = form.get('active');
  if (typeof id !== 'string' || id.length > 80 || !['1', '0'].includes(active)) redirect('/admin?notice=invalid');
  await rows('UPDATE card_products SET active=$1 WHERE id=$2', [active === '1', id]);
  redirect('/admin?notice=updated');
}
