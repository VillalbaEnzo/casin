import bj from './blackjack.js'; import vp from './videopoker.js'; import he from './holdem.js'; import ed from './edge.js'; import ct from './count.js';
import { store, rules } from '../store.js';
import { shuffle } from '../util.js';
export const GAMES = [bj, vp, he, ed, ct];
export const gameOf = id => GAMES.find(g => g.id === id.split(':')[0]);
export const ctx = () => ({ rules: rules() });

/** Choisit n questions : d'abord ce qui est à revoir, puis du neuf dans l'ordre du cours, puis les cases fragiles. */
export function plan(pool, n, { fresh = 0.5 } = {}) {
  const now = Date.now(), box = id => store.items.get(id)?.box || 0, seen = pool.filter(box);
  const due = seen.filter(id => store.items.get(id).due <= now).sort((a, b) => box(a) - box(b)).slice(0, Math.ceil(n * 0.7));
  const nNew = Math.max(1, Math.ceil(n * fresh)), isNew = shuffle(pool.filter(id => !box(id)).slice(0, nNew * 2)).slice(0, nNew);
  const out = [...due, ...isNew].slice(0, n), rest = shuffle(seen.filter(id => !out.includes(id))).sort((a, b) => box(a) - box(b));
  out.push(...rest.slice(0, n - out.length));
  if (out.length < n) out.push(...shuffle(pool.filter(id => !out.includes(id))).slice(0, n - out.length));
  while (out.length < n) out.push(...shuffle(pool).slice(0, n - out.length));
  return spread(shuffle(out));
}
const spread = a => { for (let i = 1; i < a.length; i++) if (a[i] === a[i - 1]) { const j = a.findIndex((x, k) => x !== a[i] && a[k - 1] !== a[i] && a[k + 1] !== a[i]); if (j >= 0) [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** Prochaine leçon non validée d'un jeu. */
export const nextLesson = g => g.lessons(ctx()).find(l => !store.lessons.get(l.id)?.passed);
