'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { rows } from '../../src/db.js';
import { paisa, validDay } from '../../src/display.js';
import { requireAccount } from '../../src/session.js';

const text = (minimum, maximum) => z.string().trim().min(minimum).max(maximum);
const id = z.string().regex(/^[a-z0-9-]{1,80}$/);
const revision = z.string().regex(/^\d{1,8}$/).transform(Number);
const amount = z.string().transform(paisa).pipe(z.number().int().min(0));
const rate = amount.pipe(z.number().max(10000));
const day = z.string().refine(validDay);
const restaurantFields = z.object({
  id, revision, name: text(2, 90), city: text(2, 90), area: text(2, 90), cuisine: text(2, 90),
  description: text(12, 700), price: amount.pipe(z.number().positive()), service: rate, tax: rate,
});
const offerFields = z.object({
  id, revision, restaurant: id, card: id, discount: rate.pipe(z.number().positive()),
  cap: z.union([z.literal('').transform(() => null), amount.pipe(z.number().positive())]),
  minimum: amount, start: day, end: day,
  terms: text(8, 1000),
  days: z.array(z.enum(['0', '1', '2', '3', '4', '5', '6'])).min(1).max(7),
}).refine((data) => data.start <= data.end);

export async function saveRestaurant(form) {
  const account = await requireAccount('merchant');
  const submission = restaurantFields.safeParse(Object.fromEntries(form));
  if (!submission.success) redirect('/partners?notice=restaurant-invalid');
  const data = submission.data;
  const fields = [data.id, account.id, data.name, data.city, data.area, data.cuisine,
    data.description, data.price, data.service, data.tax];

  const [saved] = data.revision ? await rows(
    `UPDATE restaurants SET name=$3,city=$4,area=$5,cuisine=$6,description=$7,price=$8,
       service_bps=$9,tax_bps=$10,status='pending',revision=revision+1
       WHERE id=$1 AND owner_id=$2 AND revision=$11 RETURNING id`, [...fields, data.revision],
  ) : await rows(
    `INSERT INTO restaurants (id,owner_id,name,city,area,cuisine,description,price,service_bps,tax_bps,status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'pending') ON CONFLICT (id) DO NOTHING RETURNING id`, fields,
  );
  redirect(saved ? '/partners?notice=submitted' : '/partners?notice=stale');
}

export async function saveOffer(form) {
  const account = await requireAccount('merchant');
  const submission = offerFields.safeParse({ ...Object.fromEntries(form), days: form.getAll('weekday') });
  if (!submission.success) redirect('/partners?notice=offer-invalid');
  const data = submission.data;
  const fields = [data.id, account.id, data.restaurant, data.card, data.discount, data.cap,
    data.minimum, data.start, data.end, [...new Set(data.days.map(Number))].sort(), data.terms];

  const [saved] = data.revision ? await rows(
    `UPDATE offers SET card_id=$4,discount_bps=$5,cap=$6,minimum_spend=$7,starts_on=$8,
       ends_on=$9,weekdays=$10,terms=$11,status='pending',verified_at=NULL,revision=revision+1
       WHERE id=$1 AND restaurant_id=$3 AND revision=$12
       AND EXISTS (SELECT 1 FROM restaurants WHERE id=$3 AND owner_id=$2)
       AND EXISTS (SELECT 1 FROM card_products WHERE id=$4 AND active) RETURNING id`,
    [...fields, data.revision],
  ) : await rows(
    `INSERT INTO offers (id,restaurant_id,card_id,discount_bps,cap,minimum_spend,starts_on,ends_on,weekdays,terms,status)
     SELECT $1,r.id,c.id,$5::int,$6::int,$7::int,$8::date,$9::date,$10::int[],$11,'pending'
     FROM restaurants r CROSS JOIN card_products c WHERE r.id=$3 AND r.owner_id=$2 AND c.id=$4 AND c.active
     ON CONFLICT (id) DO NOTHING RETURNING id`, fields,
  );
  redirect(saved ? '/partners?notice=submitted' : '/partners?notice=stale');
}

export async function pauseOffer(form) {
  const account = await requireAccount('merchant');
  const parsed = z.object({ id, revision }).safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect('/partners?notice=stale');
  const [paused] = await rows(
    `UPDATE offers SET status='hidden',revision=revision+1 WHERE id=$1 AND revision=$2
     AND EXISTS (SELECT 1 FROM restaurants WHERE id=offers.restaurant_id AND owner_id=$3) RETURNING id`,
    [parsed.data.id, parsed.data.revision, account.id],
  );
  redirect(paused ? '/partners?notice=paused' : '/partners?notice=stale');
}
