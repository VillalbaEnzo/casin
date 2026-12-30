// Connexion Google : flux « authorization code » avec state et PKCE, entièrement côté serveur.
// Seuls l'identifiant Google et le prénom servent. L'adresse e-mail n'est ni demandée ni stockée.
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { db } from './db.js';
import { DEV, openLogin, closeLogin, readCookie, cookieOpts, limit } from './auth.js';

const ID = process.env.GOOGLE_CLIENT_ID || '', SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const ORIGIN = new URL(process.env.PUBLIC_URL || 'http://localhost:3000').origin, REDIRECT = ORIGIN + '/api/auth/google/callback';
const COOKIE = 'casin_oauth', opts = { ...cookieOpts, path: '/api/auth/google' };
const enabled = !!(ID && SECRET);
const sha = s => createHash('sha256').update(s).digest('base64url');
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function googleRoutes(api, { newUser, nameTaken }) {
  // `origin` : le retour de Google ne marche que depuis l'adresse déclarée, l'interface masque le bouton ailleurs.
  api.get('/auth/config', (_q, res) => res.json({ google: enabled ? ORIGIN : null, dev: DEV }));
  if (!enabled) return;

  api.get('/auth/google', limit(30, 9e5), (_q, res) => {
    const state = randomBytes(24).toString('base64url'), verifier = randomBytes(48).toString('base64url');
    res.cookie(COOKIE, `${state}.${verifier}`, { ...opts, maxAge: 6e5 });
    res.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
      client_id: ID, redirect_uri: REDIRECT, response_type: 'code', scope: 'openid profile', state,
      code_challenge: sha(verifier), code_challenge_method: 'S256', prompt: 'select_account' }));
  });

  api.get('/auth/google/callback', limit(30, 9e5), async (req, res) => {
    const back = r => res.redirect('/?auth=' + r);
    const [state, verifier] = (readCookie(req, COOKIE) || '').split('.'); res.clearCookie(COOKIE, opts);
    if (req.query.error) return back('annule');
    if (typeof req.query.code !== 'string' || typeof req.query.state !== 'string' || !state || !verifier || !same(req.query.state, state)) return back('echec');
    try {
      const who = await identity(req.query.code, verifier), user = attachUser(req.user, who);
      if (!user) return back('dejalie');
      closeLogin(req, res); openLogin(res, user.id); back('ok');
    } catch (e) { console.error('Connexion Google :', e.message); back('echec'); }
  });

  async function identity(code, verifier) {
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', signal: AbortSignal.timeout(10e3),
      body: new URLSearchParams({ code, client_id: ID, client_secret: SECRET, redirect_uri: REDIRECT, grant_type: 'authorization_code', code_verifier: verifier }) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.id_token) throw new Error(`échange refusé (${data.error || r.status})`);
    // Jeton reçu directement de Google en TLS : la norme OpenID dispense alors de vérifier la signature.
    const c = JSON.parse(Buffer.from(data.id_token.split('.')[1], 'base64url').toString());
    if (c.aud !== ID || !['https://accounts.google.com', 'accounts.google.com'].includes(c.iss) || !(c.exp * 1000 > Date.now()) || !c.sub) throw new Error('jeton invalide');
    return c;
  }
  /** Compte déjà lié, sinon ancien compte ouvert dans ce navigateur (il garde sa progression), sinon nouveau compte. */
  function attachUser(current, { sub, given_name, name }) {
    const known = db.prepare('SELECT * FROM users WHERE google_sub = ?').get(sub); if (known) return known;
    if (current?.google_sub && !current.google_sub.startsWith('dev:')) return null;
    if (current && !current.is_guest) { db.prepare('UPDATE users SET google_sub=? WHERE id=?').run(sub, current.id); return current; }
    const pseudo = freeName(given_name || name);
    if (current) { db.prepare('UPDATE users SET username=?, is_guest=0, google_sub=? WHERE id=?').run(pseudo, sub, current.id); return current; }
    return newUser(pseudo, sub);
  }
  function freeName(raw) {
    let base = String(raw || '').normalize('NFC').replace(/[^\p{L}\p{N}_.-]/gu, '').slice(0, 14); if (base.length < 3) base = 'Joueur';
    let n = base; while (nameTaken(n)) n = `${base}-${randomInt(1000, 100000)}`; return n;
  }
}
