// Joueurs automatiques. Un bot ne connaît que ce qu'un humain verrait à sa place :
// ses cartes, le tableau, les mises, et les cartes déjà tombées du sabot.
import { advise, cleanRules, handValue } from '../../public/js/engine/blackjack.js';

const NAMES = ['Marcel', 'Ginette', 'Dédé', 'Solange', 'Tony', 'Raymonde', 'Gaston', 'Josiane', 'Lucky', 'Yvette', 'Basile', 'Rita', 'Norbert', 'Paulette', 'Vito', 'Colette', 'Armand', 'Suzy'];
const any = a => a[Math.floor(Math.random() * a.length)];
export function botName(taken) {
  const used = new Set(taken.map(n => n.toLowerCase())), free = NAMES.filter(n => !used.has(n.toLowerCase()));
  if (free.length) return any(free);
  let i = 2; while (used.has(`marcel ${i}`)) i++; return `Marcel ${i}`;
}

// ---------- Blackjack ----------
/** Jeu instinctif : on tire jusqu'à 16 sans regarder le croupier. */
function instinct(cards, can) {
  const { total: t } = handValue(cards);
  if (can.P && Math.random() < 0.5) return 'P';
  if (can.D && (t === 10 || t === 11) && Math.random() < 0.5) return 'D';
  return t < 16 ? 'H' : 'S';
}
const SLIPS = { 1: 0.65, 2: 0.12, 3: 0 };
export const bjMove = (level, cards, up, rules, can) => (Math.random() < SLIPS[level] ? instinct(cards, can) : advise(cards, up, cleanRules(rules), can));
/** `count` : compte vrai du sabot. `last` : { bet, net } de la main précédente. */
export function bjBet(level, { min, limit, chips, count = 0, last }) {
  let units = level === 1 ? any([1, 1, 2, 3, 5]) : level === 2 ? any([1, 2, 2, 3]) : 1 + Math.min(11, Math.max(0, Math.floor(count) - 1) * 3);
  let bet = min * units;
  if (level === 1 && last?.net < 0 && Math.random() < 0.6) bet = last.bet * 2; // le débutant court après ses pertes
  return Math.floor(Math.max(min, Math.min(bet, limit, chips)));
}

// ---------- Hold'em ----------
const topStraight = m => { for (let h = 12; h >= 4; h--) if ((m >> (h - 4) & 31) === 31) return h; return (m & 0x100f) === 0x100f ? 3 : -1; };
/** Force d'une main de sept cartes, pour comparer vite. Même ordre que `best` de holdem.js. */
export function rank7(cards) {
  const n = new Uint8Array(13), suits = [0, 0, 0, 0], count = [0, 0, 0, 0]; let mask = 0;
  for (const c of cards) { n[c.r]++; suits[c.s] |= 1 << c.r; count[c.s]++; mask |= 1 << c.r; }
  const pack = (cat, ...k) => k.reduce((a, r, i) => a + (r << (16 - 4 * i)), cat << 20);
  const highs = (m, k, skip = 0) => { const out = []; for (let r = 12; r >= 0 && out.length < k; r--) if (m >> r & 1 && !(skip >> r & 1)) out.push(r); return out; };
  const f = count.findIndex(x => x >= 5);
  if (f >= 0) { const s = topStraight(suits[f]); if (s >= 0) return pack(8, s); }
  let four = -1, three = -1; const pairs = [];
  for (let r = 12; r >= 0; r--) { if (n[r] === 4) four = r; else if (n[r] === 3 && three < 0) three = r; else if (n[r] >= 2) pairs.push(r); }
  if (four >= 0) return pack(7, four, ...highs(mask, 1, 1 << four));
  if (three >= 0 && pairs.length) return pack(6, three, pairs[0]);
  if (f >= 0) return pack(5, ...highs(suits[f], 5));
  const s = topStraight(mask); if (s >= 0) return pack(4, s);
  if (three >= 0) return pack(3, three, ...highs(mask, 2, 1 << three));
  if (pairs.length > 1) return pack(2, pairs[0], pairs[1], ...highs(mask, 1, 1 << pairs[0] | 1 << pairs[1]));
  if (pairs.length) return pack(1, pairs[0], ...highs(mask, 3, 1 << pairs[0]));
  return pack(0, ...highs(mask, 5));
}
/** Part du pot gagnée en moyenne contre `foes` mains inconnues, par tirages au sort. */
export function equity(hole, board, foes, sims) {
  const seen = new Set([...hole, ...board].map(c => c.r * 4 + c.s)), rest = [];
  for (let i = 0; i < 52; i++) if (!seen.has(i)) rest.push({ r: i >> 2, s: i & 3 });
  const need = 5 - board.length + 2 * foes; let sum = 0;
  for (let k = 0; k < sims; k++) {
    for (let i = 0; i < need; i++) { const j = i + Math.floor(Math.random() * (rest.length - i)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const table = [...board, ...rest.slice(0, 5 - board.length)], mine = rank7([...hole, ...table]); let ties = 1, lost = false;
    for (let f = 0; f < foes && !lost; f++) { const at = 5 - board.length + 2 * f, r = rank7([rest[at], rest[at + 1], ...table]); if (r > mine) lost = true; else if (r === mine) ties++; }
    if (!lost) sum += 1 / ties;
  }
  return sum / sims;
}
// sims : précision du calcul ; blur : erreur de jugement ; tight : exigence pour payer ; push : envie de relancer ; bluff
const STYLE = {
  1: { sims: 40, blur: 0.17, tight: 0.7, push: 0.18, bluff: 0.02, fear: 0 },
  2: { sims: 120, blur: 0.07, tight: 0.95, push: 0.45, bluff: 0.05, fear: 0.06 },
  3: { sims: 350, blur: 0.015, tight: 1.02, push: 0.8, bluff: 0.1, fear: 0.13 },
};
/** Décision d'un bot : { do, to }. `o` : options de la main ; `bet` : ce qu'il a déjà misé sur ce tour. */
export function heAct(level, { hole, board, pot, bet, stack, foes, bb, o }) {
  const S = STYLE[level], n = board.length ? foes : Math.min(2, foes), size = o.call / Math.max(pot, 1);
  const raw = equity(hole, board, n, S.sims) + (Math.random() * 2 - 1) * S.blur;
  const eq = raw - S.fear * Math.min(1, size * 1.4) * (o.call > bb ? 1 : 0); // une grosse mise annonce rarement une main au hasard
  const edge = eq * (n + 1), price = o.call / (pot + o.call) * (!board.length && o.call <= bb ? 0.8 : 1), big = o.call > stack * 0.4;
  const raise = part => {
    const step = Math.max(1, Math.round(bb / 2)), want = Math.round((bet + o.call + part * (pot + o.call)) / step) * step;
    let to = Math.min(o.max, Math.max(o.min, want));
    if (to > o.max * 0.7) { if (edge < 1.55) return { do: 'call' }; to = o.max; } // engagé à ce point, autant mettre tapis
    return { do: 'raise', to };
  };
  if (o.raise && edge > (o.call ? 1.5 : 1.25) && Math.random() < S.push) return raise(0.45 + Math.random() * 0.5);
  if (o.raise && !big && size < 0.6 && foes <= 2 && Math.random() < S.bluff) return raise(0.5 + Math.random() * 0.25);
  if (!o.call) return { do: 'call' };
  return { do: eq > price * S.tight + (big ? 0.04 * (level - 1) : 0) ? 'call' : 'fold' };
}
