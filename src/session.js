import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { database, rows } from './db.js';

const cookieName = 'smart_dining_session';
const lifetime = 60 * 60 * 24 * 14;
const tokenHash = (token) => createHash('sha256').update(token).digest('hex');

export const currentAccount = cache(async () => {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const [account] = await rows(
    `SELECT accounts.id, accounts.name, accounts.email, accounts.role
     FROM sessions JOIN accounts ON accounts.id = sessions.account_id
     WHERE token_hash = $1 AND expires_at > now()`, [tokenHash(token)],
  );
  return account ?? null;
});

export async function requireAccount(role) {
  const account = await currentAccount();
  if (!account) redirect('/account');
  if (role && account.role !== role) redirect('/?notice=forbidden');
  return account;
}

export async function startSession(accountId) {
  const token = randomBytes(32).toString('base64url');
  const jar = await cookies();
  const previous = jar.get(cookieName)?.value;
  const db = await database();
  await db.transaction(async (tx) => {
    await tx.query('DELETE FROM sessions WHERE expires_at <= now() OR token_hash = $1', [previous ? tokenHash(previous) : '']);
    await tx.query(
      'INSERT INTO sessions (token_hash, account_id, expires_at) VALUES ($1,$2,$3)',
      [tokenHash(token), accountId, new Date(Date.now() + lifetime * 1000).toISOString()],
    );
  });
  jar.set(cookieName, token, {
    httpOnly: true,
    secure: process.env.SECURE_COOKIES === '1' || Boolean(process.env.DATABASE_URL && process.env.SECURE_COOKIES !== '0'),
    sameSite: 'lax',
    path: '/',
    maxAge: lifetime,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) await rows('DELETE FROM sessions WHERE token_hash = $1', [tokenHash(token)]);
  jar.delete(cookieName);
}
