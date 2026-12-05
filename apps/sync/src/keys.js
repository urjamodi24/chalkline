/**
 * Credentials a browser sends with each connection or request:
 * - its Supabase access token, when signed in, and
 * - the room key: a random secret the browser makes the first time it opens a room.
 *   The server keeps only its hash. Holding the key makes you the room's creator,
 *   which lets you edit and host a quiz and save the room to your account.
 *
 * WebSockets send them as subprotocols ("chalkline", "t.<token>", "k.<key>") rather than
 * in the URL, so they never end up in request logs. HTTP requests use the
 * Authorization and X-Chalkline-Key headers.
 */
import { createHash, timingSafeEqual } from 'node:crypto';

export const PROTOCOL = 'chalkline';
const KEY_RE = /^[A-Za-z0-9_-]{16,64}$/;
const TOKEN_RE = /^[A-Za-z0-9._-]{20,4096}$/;

export function hashKey(key) {
  return createHash('sha256').update(key).digest('hex');
}

export function keyMatches(key, hash) {
  if (!key || !hash) return false;
  const a = Buffer.from(hashKey(key), 'hex');
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

const clean = (value, re) => (typeof value === 'string' && re.test(value) ? value : null);

/** @param {string | undefined} header  Sec-WebSocket-Protocol */
export function credentialsFromProtocols(header) {
  const parts = (header || '').split(',').map((s) => s.trim());
  const find = (prefix) => parts.find((p) => p.startsWith(prefix))?.slice(prefix.length);
  return { token: clean(find('t.'), TOKEN_RE), key: clean(find('k.'), KEY_RE) };
}

/** @param {import('node:http').IncomingMessage} req */
export function credentialsFromHeaders(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  return {
    token: clean(token, TOKEN_RE),
    key: clean(req.headers['x-chalkline-key'], KEY_RE),
  };
}

/** The client address, behind Railway's proxy too. */
export function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded) return forwarded.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}
