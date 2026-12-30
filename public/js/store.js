import { localDay, toast, celebrate, sound, esc } from './util.js';
import { PRESETS, cleanRules } from './engine/blackjack.js';
import { MASTERED } from './engine/progress.js';
import { bilans } from './bilans.js';
import { makeGuest, guestName } from './guest.js';

export const store = { user: null, items: new Map(), lessons: new Map(), badges: [], sessions: [], days: [], streak: { days: 0 }, today: 0, table: null };
export { MASTERED };
export const BOXES = ['Jamais vue', 'À retravailler', 'Vue', 'En progrès', 'Maîtrisée', 'Ancrée'];
export const BADGES = {
  first: ['Première main', 'Répondre à une question'], hundred: ['Centurion', '100 réponses'], thousand: ['Mille mains', '1 000 réponses'],
  combo10: ['Dix d’affilée', '10 bonnes réponses de suite'], combo25: ['Main chaude', '25 bonnes réponses de suite'],
  days3: ['Habitude', '3 jours de suite'], days7: ['Semaine pleine', '7 jours de suite'], days30: ['Un mois au tapis', '30 jours de suite'],
  comeback: ['Revanche', 'Redresser 5 cases ratées au moins deux fois'], mastery50: ['Mémoire longue', '50 cases maîtrisées'],
  grid: ['De mémoire', 'Une grille à blanc sans faute'], exam: ['Diplômé', 'Réussir l’examen de blackjack'],
  curious: ['Touche-à-tout', 'Essayer les cinq disciplines'], table100: ['Pilier de table', '100 mains à la table libre'], coach: ['Le coach se tait', '95 % de bons choix sur 100 décisions à la table'],
};
const TITLES = ['Touriste', 'Curieux', 'Apprenti', 'Habitué', 'Initié', 'Stratège', 'Tacticien', 'Expert', 'Maître du tapis'];
export function level(xp) {
  const n = Math.floor((1 + Math.sqrt(1 + xp / 12.5)) / 2), base = 50 * n * (n - 1), next = 50 * n * (n + 1);
  return { n, title: TITLES[Math.min(TITLES.length - 1, Math.floor((n - 1) / 2))], into: xp - base, span: next - base, frac: (xp - base) / (next - base) };
}
export const rules = () => cleanRules(store.user?.settings.rules || PRESETS.classic.rules);
export const goal = () => store.user?.settings.goal || 20;
export const mastery = ids => (ids.length ? ids.reduce((n, id) => n + Math.min(MASTERED, store.items.get(id)?.box || 0), 0) / (ids.length * MASTERED) : 0);
export const dueItems = () => { const now = Date.now(); return [...store.items.values()].filter(i => i.due <= now).sort((a, b) => a.box - b.box || a.due - b.due); };

// Invité : `guest` tient lieu de serveur. Seul son nom reste dans l'onglet, pour survivre à un rechargement en pleine partie.
const GUEST = 'casin:invite'; let guest = null;
export const enterGuest = (name = guestName()) => { guest = makeGuest(name, localDay); apply(guest.snapshot()); };
export const leaveGuest = () => apply({ user: null, waiting: store.waiting });

export async function api(method, path, body) {
  if (guest && !path.startsWith('/auth/')) return guest.call(method, path, body);
  let r;
  try { r = await fetch('/api' + path, { method, headers: { 'content-type': 'application/json', 'x-day': localDay() }, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch { throw new Error('Le serveur ne répond pas. Vérifie qu’il tourne toujours.'); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status === 401 && store.user) { store.user = null; location.hash = '#/'; } throw new Error(data.error || 'Une erreur est survenue.'); }
  return data;
}
export const bus = new EventTarget();
const changed = () => bus.dispatchEvent(new Event('change'));
export function apply(s) {
  store.guest = !!s.guest;
  if (s.guest) sessionStorage.setItem(GUEST, s.user.name);
  else { guest = null; if (sessionStorage.getItem(GUEST)) { sessionStorage.removeItem(GUEST); sessionStorage.removeItem('casin:pseudo'); } }
  if (!s.user && store.user) bilans.clear(); // déconnexion, pas simple rechargement
  if (!s.user) Object.assign(store, { user: null, waiting: s.waiting || null, items: new Map(), lessons: new Map(), badges: [], sessions: [], days: [], streak: { days: 0 }, today: 0 });
  else Object.assign(store, s, { items: new Map(s.items.map(i => [i.id, i])), lessons: new Map(s.lessons.map(l => [l.id, l])) });
  sound.on = store.user ? store.user.settings.sound !== false : true;
  changed();
}
export async function load() {
  const [me, conf] = await Promise.all([api('GET', '/me'), api('GET', '/auth/config').catch(() => ({}))]);
  Object.assign(store, { google: conf.google === location.origin, googleAt: conf.google, dev: !!conf.dev }); // Google ne renvoie que vers l'adresse déclarée
  const name = sessionStorage.getItem(GUEST); apply(me); if (!store.user && name) enterGuest(name);
}
export const saveSettings = async b => apply(await api('PUT', '/settings', b));
export function announce(badges = []) {
  for (const b of badges) if (BADGES[b]) { toast(`<b>Badge : ${esc(BADGES[b][0])}</b><span>${esc(BADGES[b][1])}</span>`, 5500); store.badges.push({ id: b, at: Date.now() }); }
}

/** Séance d'entraînement : créée au premier envoi, réponses envoyées dans l'ordre. */
export class Session {
  constructor(game, mode, label) { this.meta = { game, mode, label }; this.chain = Promise.resolve(); this.xp = 0; }
  queue(fn) { const p = this.chain.then(fn); this.chain = p.catch(() => {}); return p; }
  async open() { this.id ??= (await api('POST', '/sessions', this.meta)).id; return this.id; }
  attempt(a) {
    return this.queue(async () => {
      const r = await api('POST', `/sessions/${await this.open()}/attempts`, a), before = level(store.user.xp).n;
      store.items.set(r.item.id, r.item); store.user.xp += r.gain; store.today++; this.xp += r.gain;
      if (!store.streak.doneToday) { store.streak.doneToday = true; store.streak.days++; }
      if (store.today === goal()) { toast('<b>Objectif du jour atteint</b><span>Tu peux t’arrêter là, c’est déjà une bonne journée.</span>', 6000); celebrate(); }
      const now = level(store.user.xp); if (now.n > before) toast(`<b>Niveau ${now.n}</b><span>${now.title}</span>`, 5000);
      announce(r.badges); changed();
      return r;
    }).catch(e => { toast(`<b>Réponse non enregistrée</b><span>${esc(e.message)}</span>`); throw e; });
  }
  finish(body = {}) {
    return this.queue(async () => { const r = await api('POST', `/sessions/${await this.open()}/finish`, body); apply(r.state); if (r.badges.length) announce(r.badges); return r; });
  }
}
