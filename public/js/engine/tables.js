// Règles d'une table multijoueur : valeurs par défaut et bornes, partagées par le navigateur et le serveur.
import { cleanRules } from './blackjack.js';

export const TABLES = {
  bj: { name: 'Blackjack', side: 'jeux', max: 7, desc: 'Tous contre le croupier, chacun sa mise.' },
  he: { name: 'Texas Hold’em', side: 'jeux', max: 9, desc: 'No limit, les uns contre les autres.' },
  triche: { name: 'Le Tricheur', side: 'jeux', max: 6, desc: 'Un vrai blackjack, et un tricheur parmi vous.' },
  ardoise: { name: 'L’ardoise', side: 'jeux', max: 7, desc: 'On mise des gorgées, et on règle plus tard.' },
  quiz: { name: 'Quiz en direct', side: 'entrainement', max: 12, desc: 'La même question pour tous. Juste et vite, ça rapporte plus.' },
  coach: { name: 'Blackjack coaché', side: 'entrainement', max: 7, desc: 'Une vraie table, et le coach note chaque décision.' },
};
export const LEVELS = { 1: 'Débutant', 2: 'Habitué', 3: 'Requin' };
export const LEVEL_TEXT = { 1: 'Joue à l’instinct, paie trop, se trompe souvent.', 2: 'Connaît les bases, avec quelques écarts.', 3: 'Calcule tout, relance fort, pardonne peu.' };
export const EMOTES = ['👏', '😂', '😱', '🔥', '😎', '💀'];
export const TOPICS = { mix: 'Tout mélanger', bj: 'Blackjack', vp: 'Vidéo poker', he: 'Texas Hold’em', ed: 'Les maths de la maison', ct: 'Comptage Hi-Lo' };
const BJ = { max: 7, chips: 1000, time: 30, min: 10, limit: 500, decks: 6, pays: 1.5, h17: false, enhc: false, surr: true };
export const DEFAULTS = {
  bj: BJ, coach: BJ,
  triche: { ...BJ, max: 6, limit: 50, decks: 1, seuil: 5, cheatTime: 30 },
  ardoise: { ...BJ, min: 2, limit: 4, pays: 1, every: 5, cap: 3, bar: true },
  he: { max: 9, chips: 1000, time: 30, sb: 5, bb: 10 },
  quiz: { max: 12, time: 20, topic: 'mix', n: 10, h17: false, enhc: false, surr: true },
};
const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
/** Ramène des réglages reçus à des valeurs jouables. `base` : réglages actuels de la table. */
export function cleanSettings(game, raw = {}, base = DEFAULTS[game]) {
  const s = { ...base, ...(raw && typeof raw === 'object' ? raw : {}) }, d = DEFAULTS[game];
  const out = { max: int(s.max, 2, TABLES[game].max, d.max), time: int(s.time, 5, 120, d.time) };
  if (game === 'quiz') return { ...out, topic: Object.hasOwn(TOPICS, s.topic) ? s.topic : 'mix', n: int(s.n, 3, 50, d.n), ...cleanRules(s) };
  out.chips = int(s.chips, 1, 1e6, d.chips);
  if (game === 'he') { out.sb = int(s.sb, 1, 1e5, d.sb); out.bb = int(s.bb, Math.max(2, out.sb), 2e5, Math.max(d.bb, out.sb)); return out; }
  // L'ardoise : la mise est en gorgées, et l'addition reste plafonnée quoi qu'il arrive. Avec l'abandon, on mise deux par deux (2 ou 4), pour que la moitié tombe juste.
  if (game === 'ardoise') { const r = cleanRules(s), n = int(s.limit, 1, 5, d.limit); return { ...out, chips: d.chips, min: r.surr ? 2 : 1, limit: r.surr ? (n > 2 ? 4 : 2) : n, every: int(s.every, 4, 12, d.every), cap: int(s.cap, 1, 4, d.cap), bar: !!s.bar, decks: d.decks, pays: 1, ...r }; }
  out.min = int(s.min, 1, 1e5, d.min); out.limit = int(s.limit, out.min, 1e6, Math.max(d.limit, out.min));
  // Le Tricheur : un seul jeu et une carte cachée au croupier. Des mises trop fortes rempliraient la caisse noire d'un coup.
  if (game === 'triche') Object.assign(out, { max: Math.max(4, out.max), limit: Math.min(out.limit, out.min * 10), chips: Math.max(out.chips, out.min * 20), seuil: int(s.seuil, 2, 12, d.seuil), cheatTime: int(s.cheatTime, 10, 90, d.cheatTime) });
  return { ...out, decks: int(s.decks, 1, 8, d.decks), pays: Number(s.pays) === 1.2 ? 1.2 : 1.5, ...cleanRules(s), ...(game === 'triche' && { decks: 1, enhc: false, surr: !!s.surr }) };
}
export const cleanCode = c => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
/** Pseudo de table nettoyé, ou null s'il ne convient pas. */
export function cleanName(n) {
  const s = String(n ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
  return /^[\p{L}\p{N}_. -]{2,16}$/u.test(s) ? s : null;
}
