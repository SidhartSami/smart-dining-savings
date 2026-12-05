import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const dummyHash = '00000000000000000000000000000000:' + '00'.repeat(64);

export const validEmail = (value) =>
  typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export const validPassword = (value) =>
  typeof value === 'string' && value.length >= 10 && Buffer.byteLength(value) <= 256;

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await derive(password, salt, 64);
  return `${salt}:${key.toString('hex')}`;
}

export async function verifyPassword(password, stored = dummyHash) {
  const [salt, expected] = stored.split(':');
  const key = await derive(password, salt, 64);
  return timingSafeEqual(key, Buffer.from(expected, 'hex'));
}
