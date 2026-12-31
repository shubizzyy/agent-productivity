import { createHmac, timingSafeEqual, createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

const COOKIE = 'session';
const DAYS = 7;

function password() {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  if (process.env.NODE_ENV === 'production') throw new Error('ADMIN_PASSWORD is not set.');
  return 'admin';
}
const hash = (s) => createHash('sha256').update(String(s)).digest();
export const sameSecret = (a, b) => timingSafeEqual(hash(a), hash(b));
const sign = (expires) => createHmac('sha256', password()).update('session:' + expires).digest('hex');

export async function signIn(attempt) {
  if (!sameSecret(attempt, password())) return false;
  const expires = String(Date.now() + DAYS * 864e5);
  (await cookies()).set(COOKIE, `${expires}.${sign(expires)}`, {
    httpOnly: true, sameSite: 'lax', secure: !!process.env.VERCEL, path: '/', maxAge: DAYS * 86400,
  });
  return true;
}
export const signOut = async () => (await cookies()).delete(COOKIE);

export async function isAdmin() {
  const [expires, mac] = ((await cookies()).get(COOKIE)?.value || '').split('.');
  return !!mac && sameSecret(mac, sign(expires)) && Number(expires) > Date.now();
}
export async function requireAdmin() {
  if (!(await isAdmin())) redirect('/login');
}
