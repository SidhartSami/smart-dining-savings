'use server';

import { randomUUID, createHash } from 'node:crypto';
import { redirect } from 'next/navigation';
import { rows } from '../../src/db.js';
import { hashPassword, validEmail, validPassword, verifyPassword } from '../../src/passwords.js';
import { endSession, startSession } from '../../src/session.js';

const landing = { admin: '/admin', merchant: '/partners', diner: '/cards' };

async function allowedAttempt(purpose, email, limit) {
  const key = createHash('sha256').update(`${purpose}:${email}`).digest('hex');
  const [result] = await rows(
    `INSERT INTO auth_attempts (key, attempts, resets_at) VALUES ($1,1,now() + INTERVAL '15 minutes')
     ON CONFLICT (key) DO UPDATE SET
       attempts = CASE WHEN auth_attempts.resets_at <= now() THEN 1 ELSE auth_attempts.attempts + 1 END,
       resets_at = CASE WHEN auth_attempts.resets_at <= now() THEN EXCLUDED.resets_at ELSE auth_attempts.resets_at END
     RETURNING attempts`, [key],
  );
  return result.attempts <= limit;
}

export async function signIn(form) {
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const password = form.get('password');
  if (!validEmail(email) || !validPassword(password)) redirect('/account?notice=credentials');
  if (!(await allowedAttempt('signin', email, 12))) redirect('/account?notice=rate');
  const [account] = await rows('SELECT id, role, password_hash FROM accounts WHERE email = $1', [email]);
  const matches = await verifyPassword(password, account?.password_hash);
  if (!account || !matches) redirect('/account?notice=credentials');
  await startSession(account.id);
  redirect(landing[account.role]);
}

export async function register(form) {
  const name = String(form.get('name') ?? '').trim();
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const password = form.get('password');
  const role = form.get('role');
  if (!validEmail(email) || !validPassword(password) || name.length < 2 || name.length > 80 ||
      (role !== 'diner' && role !== 'merchant')) redirect('/account?mode=join&notice=invalid');
  if (!(await allowedAttempt('register', email, 4))) redirect('/account?mode=join&notice=rate');

  const [account] = await rows(
    `INSERT INTO accounts (id,name,email,password_hash,role) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (email) DO NOTHING RETURNING id`,
    [randomUUID(), name, email, await hashPassword(password), role],
  );
  if (!account) redirect('/account?mode=join&notice=exists');
  await startSession(account.id);
  redirect(landing[role]);
}

export async function signOut() {
  await endSession();
  redirect('/');
}
