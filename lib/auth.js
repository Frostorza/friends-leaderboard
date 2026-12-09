// Password hashing and signed session cookies. Server-only.
import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { getUserById } from './store';

const COOKIE = 'lb_session';
const MAX_AGE = 60 * 24 * 60 * 60; // 60 days, in seconds

// Signs session cookies. Set SESSION_SECRET to choose your own; otherwise the
// database token (already secret, already set by Vercel) is used.
const SECRET =
  process.env.SESSION_SECRET ||
  process.env.KV_REST_API_TOKEN ||
  process.env.UPSTASH_REDIS_REST_TOKEN ||
  'local-dev-only-secret';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

const sign = (value) => crypto.createHmac('sha256', SECRET).update(value).digest('base64url');

export async function startSession(userId) {
  const expires = Date.now() + MAX_AGE * 1000;
  const payload = `${Buffer.from(userId).toString('base64url')}.${expires}`;
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

async function sessionKey() {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return null;
  const [user, expires, sig] = value.split('.');
  if (!user || !expires || !sig) return null;
  const good = Buffer.from(sign(`${user}.${expires}`));
  const given = Buffer.from(sig);
  if (good.length !== given.length || !crypto.timingSafeEqual(good, given)) return null;
  if (Number(expires) < Date.now()) return null;
  return Buffer.from(user, 'base64url').toString();
}

export async function getCurrentUser() {
  const id = await sessionKey();
  if (!id) return null;
  const user = await getUserById(id);
  return user ? { id: user.id, name: user.name, color: user.color || '' } : null;
}
