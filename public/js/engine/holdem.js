// Texas Hold'em : ouvertures préflop (6 joueurs, 100 blindes) et cotes de tirage.
export const RANKS = '23456789TJQKA';
export const POSITIONS = { UTG: 'Premier à parler', HJ: 'Hijack', CO: 'Cutoff', BTN: 'Bouton', SB: 'Petite blinde' };
export const BEHIND = { UTG: 5, HJ: 4, CO: 3, BTN: 2, SB: 1 };
// Point de départ raisonnable et simplifié, pas une solution exacte.
export const RFI = {
  UTG: '66+ A2s+ K9s+ QTs+ JTs T9s ATo+ KJo+',
  HJ: '55+ A2s+ K8s+ Q9s+ J9s+ T9s 98s ATo+ KJo+ QJo',
  CO: '22+ A2s+ K5s+ Q8s+ J8s+ T8s+ 97s+ 87s 76s 65s A8o+ KTo+ QTo+ JTo',
  BTN: '22+ A2s+ K2s+ Q4s+ J6s+ T6s+ 96s+ 85s+ 75s+ 64s+ 54s A2o+ K8o+ Q9o+ J9o+ T9o 98o',
  SB: '22+ A2s+ K4s+ Q6s+ J7s+ T7s+ 97s+ 86s+ 75s+ 65s 54s A5o+ K9o+ Q9o+ J9o+ T9o',
};
export function expand(range) {
  const out = new Set();
  for (const tok of range.split(' ')) {
    const plus = tok.endsWith('+'), [a, b, s] = tok.replace('+', ''), i = RANKS.indexOf(a), j = RANKS.indexOf(b);
    if (a === b) for (let r = i; r <= (plus ? 12 : i); r++) out.add(RANKS[r] + RANKS[r]);
    else for (let r = j; r < (plus ? i : j + 1); r++) out.add(a + RANKS[r] + s);
  }
  return out;
}
export const RANGES = Object.fromEntries(Object.entries(RFI).map(([p, r]) => [p, expand(r)]));
export const comboCount = h => (h.length === 2 ? 6 : h[2] === 's' ? 4 : 12);
export const rangePct = p => [...RANGES[p]].reduce((n, h) => n + comboCount(h), 0) / 1326;
export const ALL_HANDS = [];
for (let i = 12; i >= 0; i--) for (let j = 12; j >= 0; j--) ALL_HANDS.push(i === j ? RANKS[i] + RANKS[i] : i > j ? RANKS[i] + RANKS[j] + 's' : RANKS[j] + RANKS[i] + 'o');
export const FAMILIES = { pair: 'Paires', axs: 'As assortis', axo: 'As dépareillés', bws: 'Figures assorties', bwo: 'Figures dépareillées', mids: 'Autres assorties', mido: 'Autres dépareillées' };
export function family(h) {
  if (h.length === 2) return 'pair';
  const s = h[2] === 's', big = RANKS.indexOf(h[1]) >= 8;
  return h[0] === 'A' ? (s ? 'axs' : 'axo') : big ? (s ? 'bws' : 'bwo') : s ? 'mids' : 'mido';
}
/** Main proche de la frontière : sa voisine directe se joue autrement. */
export function isBorder(h, pos) {
  const R = RANGES[pos], i = RANKS.indexOf(h[0]), j = RANKS.indexOf(h[1]), me = R.has(h);
  const near = h.length === 2 ? [i - 1, i + 1].filter(x => RANKS[x]).map(x => RANKS[x] + RANKS[x]) : [j - 1, j + 1].filter(x => x >= 0 && x < i).map(x => h[0] + RANKS[x] + h[2]);
  return near.some(n => R.has(n) !== me);
}

// ---------- Tirages ----------
// Cartes "As" = as de pique. `target` : ce qui complète la main.
export const DRAWS = {
  flush: { name: 'Tirage couleur', goal: 'compléter ta couleur', two: true, tip: '13 cartes de la couleur, moins les 4 que tu vois : 9.', ex: ['Ah 7h Kh 4h 9c 2d', 'Qd 8d Kd 3d 6s 2c'] },
  oesd: { name: 'Quinte par les deux bouts', goal: 'compléter ta quinte', two: true, tip: 'Deux rangs te complètent, 4 cartes chacun : 8.', ex: ['9s 8d 7h 6c Kd 2s', 'Js Td 9h 8c 2d 3s'] },
  gut: { name: 'Quinte ventrale', goal: 'compléter ta quinte', two: true, tip: 'Un seul rang bouche le trou : 4.', ex: ['9s 8d 6h 5c Kd 2s', 'Kh Qd Js 9c 4h 2d'] },
  combo: { name: 'Couleur + quinte ouverte', goal: 'faire couleur ou quinte', two: true, tip: '9 pour la couleur + 8 pour la quinte, moins 2 cartes comptées deux fois : 15.', ex: ['9h 8h 7h 6h Kc 2s', 'Jd Td 9d 8d 2c 3s'] },
  gutfl: { name: 'Couleur + ventrale', goal: 'faire couleur ou quinte', two: true, tip: '9 pour la couleur + 4 pour la quinte, moins 1 doublon : 12.', ex: ['9h 8h 6h 5h Kc 2s', 'Jd Td 8d 7d 2c 3s'] },
  over: { name: 'Deux cartes supérieures', goal: 'toucher une paire avec ta main', tip: '3 cartes restantes pour chacune de tes deux cartes : 6.', ex: ['As Kd 9h 6c 2d 4s', 'Ah Qs 8d 7c 3h 2s'] },
  set: { name: 'Brelan qui cherche mieux', goal: 'faire full ou carré', tip: '3 cartes pour chacun des 3 autres rangs du tableau, plus 1 pour le carré : 10.', ex: ['7s 7d 7h Kc 9d 2s', '5h 5c 5s Qd Jc 8h'] },
  twop: { name: 'Deux paires vers le full', goal: 'faire full', tip: '2 cartes restantes pour chacune de tes paires : 4.', ex: ['Ks 9d Kh 9c 4d 2s', 'Qh Jc Qs Jd 6h 3c'] },
};
const parse = s => s.split(' ').map(c => ({ r: RANKS.indexOf(c[0]), s: 'shdc'.indexOf(c[1]) }));
function complete(key, cards) {
  const n = Array(13).fill(0), f = [0, 0, 0, 0]; cards.forEach(c => { n[c.r]++; f[c.s]++; });
  const flush = f.some(x => x >= 5), has = r => n[r === -1 ? 12 : r] > 0;
  const straight = [...Array(10).keys()].some(l => [-1, 0, 1, 2, 3].every(d => has(l + d)));
  const sorted = [...n].sort((a, b) => b - a), full = sorted[0] >= 3 && sorted[1] >= 2;
  if (key === 'flush') return flush;
  if (key === 'oesd' || key === 'gut') return straight;
  if (key === 'combo' || key === 'gutfl') return flush || straight;
  if (key === 'over') return n[cards[0].r] > 1 || n[cards[1].r] > 1;
  return full || sorted[0] === 4;
}
/** Outs comptées par énumération des 46 cartes inconnues au tournant. */
export function countOuts(key, cards) {
  const seen = new Set(cards.map(c => c.r * 4 + c.s)), outs = [];
  for (let i = 0; i < 52; i++) if (!seen.has(i)) { const c = { r: i >> 2, s: i & 3 }; if (complete(key, [...cards, c])) outs.push(c); }
  return outs;
}
export function drawSpot(key, rng = Math.random) {
  const ex = DRAWS[key].ex, base = parse(ex[Math.floor(rng() * ex.length)]);
  const p = [0, 1, 2, 3].map(x => [rng(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const cards = base.map(c => ({ r: c.r, s: p[c.s] }));
  return { cards, outs: countOuts(key, cards) };
}
export const hitChance = (outs, cardsToCome) => (cardsToCome === 1 ? outs / 46 : 1 - ((47 - outs) * (46 - outs)) / (47 * 46));
/** Mise adverse `bet` dans un pot `pot` : part minimale de victoires pour suivre. */
export const priceOf = (pot, bet) => bet / (pot + 2 * bet);
export function oddsSpot(key, rng = Math.random) {
  const two = !!DRAWS[key].two && rng() < 0.5, { cards, outs } = drawSpot(key, rng), p = hitChance(outs.length, two ? 2 : 1);
  const want = rng() < 0.5, opts = [];
  for (const pot of [40, 60, 80, 100, 120, 150, 200]) for (const f of [0.05, 0.1, 0.2, 0.25, 0.33, 0.5, 0.75, 1, 1.5, 2]) {
    const bet = Math.round(pot * f / 5) * 5; if (bet) opts.push({ pot, bet, call: p > priceOf(pot, bet), gap: Math.abs(p - priceOf(pot, bet)) });
  }
  const clear = opts.filter(o => o.gap > 0.04), pick = clear.filter(o => o.call === want), pool = pick.length ? pick : clear;
  const o = pool[Math.floor(rng() * pool.length)];
  return { cards: two ? cards.slice(0, 5) : cards, outs: outs.length, two, p, ...o, need: priceOf(o.pot, o.bet), ev: p * (o.pot + 2 * o.bet) - o.bet };
}
