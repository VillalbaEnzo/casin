// Sessions. La seule façon d'en ouvrir une est la connexion Google (voir google.js).
import { randomBytes, createHash } from 'node:crypto';
import { db } from './db.js';

const DAY = 864e5, TTL = 60 * DAY, COOKIE = 'casin_sid';
const hashToken = t => createHash('sha256').update(t).digest('hex');
export const readCookie = (req, name = COOKIE) => (req.headers.cookie || '').split('; ').find(c => c.startsWith(name + '='))?.slice(name.length + 1);
export const cookieOpts = { httpOnly: true, sameSite: 'lax', path: '/', secure: process.env.COOKIE_SECURE === '1' || (process.env.PUBLIC_URL || '').startsWith('https:') };
const opts = cookieOpts;

export function openLogin(res, userId) {
  const token = randomBytes(32).toString('base64url');
  db.prepare('DELETE FROM logins WHERE expires_at < ?').run(Date.now());
  db.prepare('INSERT INTO logins VALUES (?,?,?)').run(hashToken(token), userId, Date.now() + TTL);
  res.cookie(COOKIE, token, { ...opts, maxAge: TTL });
}
export function closeLogin(req, res) {
  const t = readCookie(req); if (t) db.prepare('DELETE FROM logins WHERE token = ?').run(hashToken(t));
  res.clearCookie(COOKIE, opts);
}
/** Accès de test sans Google : jamais en https, ni quand Google est configuré. */
export const DEV = process.env.DEV_LOGIN === '1' && !(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) && !(process.env.PUBLIC_URL || '').startsWith('https:');
/** Compte réellement lié à Google. Les anciens comptes (invités, mots de passe) ne donnent plus accès à rien tant qu'ils ne le sont pas. */
export const linked = u => !!u?.google_sub && (DEV || !u.google_sub.startsWith('dev:'));
export function userOf(req) {
  const t = readCookie(req);
  return t ? db.prepare('SELECT u.* FROM logins l JOIN users u ON u.id = l.user_id WHERE l.token = ? AND l.expires_at > ?').get(hashToken(t), Date.now()) : null;
}
export function loadUser(req, _res, next) { req.user = userOf(req); next(); }
export const needUser = (req, res, next) => (linked(req.user) ? next() : res.status(401).json({ error: 'Connecte-toi avec Google pour continuer.' }));

/** Limite simple en mémoire contre les demandes en rafale. */
const hits = new Map();
export function limit(max, windowMs) {
  return (req, res, next) => {
    const now = Date.now(), k = req.path + req.ip, list = (hits.get(k) || []).filter(t => now - t < windowMs);
    if (hits.size > 5000) hits.clear();
    if (list.length >= max) return res.status(429).json({ error: 'Trop d’essais. Réessaie dans quelques minutes.' });
    list.push(now); hits.set(k, list); next();
  };
}
