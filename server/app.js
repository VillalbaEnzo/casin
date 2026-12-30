import express from 'express';
import { db } from './db.js';
import { DEV, linked, openLogin, closeLogin, loadUser, needUser, limit } from './auth.js';
import { googleRoutes } from './google.js';
import { recordAttempt, snapshot, safeDay, award } from './progress.js';

export const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1); // derrière nginx : la vraie adresse du client
app.use((_q, r, next) => {
  r.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'" });
  next();
});

const api = express.Router();
app.use('/api', api);
// JSON obligatoire en écriture : avec SameSite=Lax, cela ferme la porte aux formulaires d'un autre site.
api.use((req, res, next) => (req.method !== 'GET' && !req.is('application/json') ? res.status(415).json({ error: 'JSON attendu.' }) : next()));
api.get('/health', (_q, res) => res.json({ ok: true }));
api.use(express.json({ limit: '64kb' }), loadUser);

const bad = (res, error, code = 400) => res.status(code).json({ error });
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const int = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v) || 0)));
const day = req => safeDay(req.get('x-day'));
const send = (req, res, user = req.user) => res.json(snapshot(user, day(req)));
const nameTaken = n => db.prepare('SELECT 1 FROM users WHERE username = ?').get(n);
const newUser = (name, sub) => ({ id: db.prepare('INSERT INTO users(username,google_sub,created_at) VALUES (?,?,?)').run(name, sub, Date.now()).lastInsertRowid });

googleRoutes(api, { newUser, nameTaken });
// `waiting` : ancien compte encore ouvert dans ce navigateur, que la première connexion Google reprendra.
api.get('/me', (req, res) => (linked(req.user) ? send(req, res) : res.json({ user: null, waiting: req.user ? { name: req.user.username, xp: req.user.xp } : null })));
if (DEV) api.post('/auth/dev', limit(20, 9e5), (req, res) => {
  const name = str(req.body?.name, 12).replace(/[^\p{L}\p{N}]/gu, ''), old = req.user && !req.user.google_sub ? req.user : null;
  // Un ancien compte ouvert dans ce navigateur est repris, jamais abandonné : Google le reprendra à son tour.
  if (old) db.prepare("UPDATE users SET google_sub='dev:' || id, is_guest=0 WHERE id=?").run(old.id);
  const u = old || (name ? db.prepare('SELECT * FROM users WHERE google_sub = ?').get('dev:' + name) : db.prepare("SELECT * FROM users WHERE google_sub LIKE 'dev:%' ORDER BY id LIMIT 1").get()) || newUser('Test-' + (name || 'local'), 'dev:' + (name || 'local'));
  closeLogin(req, res); openLogin(res, u.id); send(req, res, u);
});
api.post('/auth/logout', (req, res) => { closeLogin(req, res); res.json({ user: null }); });

api.use(needUser);
api.put('/settings', (req, res) => {
  const b = req.body || {}, s = JSON.parse(req.user.settings);
  if (b.goal !== undefined) s.goal = int(b.goal, 5, 200);
  if (b.sound !== undefined) s.sound = !!b.sound;
  if (b.coach !== undefined) s.coach = ['before', 'after'].includes(b.coach) ? b.coach : 'after';
  if (b.rules) s.rules = { h17: !!b.rules.h17, enhc: !!b.rules.enhc, surr: !!b.rules.surr && !b.rules.enhc };
  db.transaction(() => {
    db.prepare('UPDATE users SET settings=? WHERE id=?').run(JSON.stringify(s), req.user.id);
    // Cases dont la bonne réponse a changé avec les règles : à réapprendre.
    const del = db.prepare('DELETE FROM items WHERE user_id=? AND item=?');
    if (Array.isArray(b.forget)) for (const i of b.forget.slice(0, 400)) del.run(req.user.id, str(i, 60));
  })();
  send(req, res);
});
api.post('/sessions', (req, res) => {
  const b = req.body || {}, game = str(b.game, 12), mode = str(b.mode, 20);
  if (!game || !mode) return bad(res, 'Séance invalide.');
  const id = db.prepare('INSERT INTO sessions(user_id,game,mode,label,day,started_at) VALUES (?,?,?,?,?,?)').run(req.user.id, game, mode, str(b.label, 80), day(req), Date.now()).lastInsertRowid;
  res.json({ id });
});
const ownSession = (req, res, next) => {
  req.session = db.prepare('SELECT * FROM sessions WHERE id=? AND user_id=?').get(int(req.params.id, 0, 1e15), req.user.id);
  return req.session ? next() : bad(res, 'Séance introuvable.', 404);
};
api.post('/sessions/:id/attempts', ownSession, (req, res) => {
  const b = req.body || {}, item = str(b.item, 60);
  if (!/^[a-z]+(:[\w+]+)+$/i.test(item) || typeof b.correct !== 'boolean') return bad(res, 'Réponse invalide.');
  const cost = Number.isFinite(b.cost) ? b.cost : null;
  res.json(recordAttempt(req.user, req.session, { item, correct: b.correct, answer: str(String(b.answer ?? ''), 40), cost, ms: int(b.ms, 0, 6e5) }, day(req)));
});
api.post('/sessions/:id/finish', ownSession, (req, res) => {
  const b = req.body || {}, s = req.session, now = Date.now();
  db.transaction(() => {
    if (s.mode === 'grid' && !s.total && b.total) { // la grille se note d'un bloc
      const total = int(b.total, 1, 100), correct = int(b.correct, 0, total), xp = Math.round(correct / 2);
      db.prepare('UPDATE sessions SET total=?, correct=?, xp=?, ended_at=? WHERE id=?').run(total, correct, xp, now, s.id);
      db.prepare('UPDATE users SET xp=xp+? WHERE id=?').run(xp, req.user.id);
    }
    if (b.lesson) {
      const score = int(b.score, 0, 100), passed = score >= int(b.pass, 50, 100) ? now : null;
      db.prepare(`INSERT INTO lessons VALUES (?,?,?,?) ON CONFLICT(user_id,lesson)
        DO UPDATE SET best=MAX(best,excluded.best), passed_at=COALESCE(passed_at,excluded.passed_at)`).run(req.user.id, str(b.lesson, 40), score, passed);
    }
  })();
  const badges = award(req.user.id, day(req));
  res.json({ badges, state: snapshot(req.user, day(req)) });
});
api.post('/table', (req, res) => {
  const b = req.body || {};
  if (b.rebuy) db.prepare('UPDATE users SET chips=1000, rebuys=rebuys+1 WHERE id=?').run(req.user.id);
  else {
    const dec = int(b.dec, 0, 40), good = int(b.good, 0, dec), net = Math.max(-1e6, Math.min(1e6, Number(b.net) || 0));
    db.prepare('UPDATE users SET chips=MAX(0,chips+?), t_hands=t_hands+1, t_dec=t_dec+?, t_good=t_good+? WHERE id=?').run(net, dec, good, req.user.id);
  }
  const u = db.prepare('SELECT chips, rebuys, t_hands AS hands, t_dec AS dec, t_good AS good FROM users WHERE id=?').get(req.user.id);
  res.json({ table: u, badges: award(req.user.id, day(req)) });
});
api.post('/reset', (req, res) => {
  db.transaction(() => {
    for (const t of ['sessions', 'items', 'lessons', 'badges']) db.prepare(`DELETE FROM ${t} WHERE user_id=?`).run(req.user.id);
    db.prepare('UPDATE users SET xp=0,best_combo=0,chips=1000,rebuys=0,t_hands=0,t_dec=0,t_good=0 WHERE id=?').run(req.user.id);
  })();
  send(req, res);
});
api.delete('/me', (req, res) => { db.prepare('DELETE FROM users WHERE id=?').run(req.user.id); closeLogin(req, res); res.json({ user: null }); });
api.use((_q, res) => bad(res, 'Introuvable.', 404));
app.use((err, _q, res, _n) => { if (!err.status) console.error(err); bad(res, err.status ? 'Requête invalide.' : 'Erreur du serveur.', err.status || 500); });
