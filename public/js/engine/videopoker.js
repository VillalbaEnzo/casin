// Vidéo poker « Valets ou mieux » 9/6. Carte = rang*4 + couleur, rang 0 (2) à 12 (As).
export const PAY = [0, 1, 2, 3, 4, 6, 9, 25, 50, 800];
export const HANDS = ['Rien', 'Paire de valets ou mieux', 'Deux paires', 'Brelan', 'Quinte', 'Couleur', 'Full', 'Carré', 'Quinte flush', 'Quinte flush royale'];
const pop = new Uint8Array(8192), straight = new Uint8Array(8192);
for (let i = 1; i < 8192; i++) pop[i] = pop[i >> 1] + (i & 1);
for (let l = 0; l < 9; l++) straight[31 << l] = 1;
straight[0b1000000001111] = 1;

export function rank5(a, b, c, d, e) {
  const A = 1 << (a >> 2), B = 1 << (b >> 2), C = 1 << (c >> 2), D = 1 << (d >> 2), E = 1 << (e >> 2);
  const m = A | B | C | D | E, n = pop[m];
  if (n === 5) {
    const s = a & 3, fl = (b & 3) === s && (c & 3) === s && (d & 3) === s && (e & 3) === s;
    if (straight[m]) return fl ? (m === 0b1111100000000 ? 9 : 8) : 4;
    return fl ? 5 : 0;
  }
  const x = A ^ B ^ C ^ D ^ E;
  if (n === 4) return (m ^ x) & 0b1111000000000 ? 1 : 0;
  if (n === 3) return pop[x] === 1 ? 2 : 3;
  return (A === x) + (B === x) + (C === x) + (D === x) + (E === x) === 1 ? 7 : 6;
}
/** EV exacte des 32 façons de garder (index = masque de bits), en mises. */
export function solve(hand) {
  const deck = []; for (let i = 0; i < 52; i++) if (!hand.includes(i)) deck.push(i);
  const out = new Float64Array(32), h = new Array(5);
  for (let mask = 0; mask < 32; mask++) {
    let k = 0; for (let i = 0; i < 5; i++) if (mask >> i & 1) h[k++] = hand[i];
    let sum = 0, n = 0;
    const rec = (i, from) => {
      if (i === 5) { sum += PAY[rank5(h[0], h[1], h[2], h[3], h[4])]; n++; return; }
      if (i === 4) { for (let j = from; j < 47; j++) sum += PAY[rank5(h[0], h[1], h[2], h[3], deck[j])]; n += 47 - from; return; }
      for (let j = from; j < 47; j++) { h[i] = deck[j]; rec(i + 1, j + 1); }
    };
    rec(k, 0); out[mask] = sum / n;
  }
  return out;
}
export const CATS = [
  ['pat', 'Main servie géante', 'Carré, quinte flush, royale : on garde tout, évidemment.'],
  ['4rf', '4 cartes vers la royale', 'La seule raison de casser une couleur, une quinte ou une paire haute. La royale paie 800 fois la mise : quatre cartes vers elle passent avant.'],
  ['made', 'Brelan, quinte, couleur, full', 'Main payante solide. Seul un tirage à 4 cartes vers la royale justifie de la casser. Un brelan se garde seul, sans carte d’accompagnement.'],
  ['4sf', '4 cartes vers la quinte flush', 'Couleur, quinte et quinte flush à la fois : ce tirage passe devant deux paires et devant une paire haute.'],
  ['2p', 'Deux paires', 'Garde les deux et cherche le full (4 cartes sur 47). N’en casse jamais une.'],
  ['hp', 'Paire haute (V, D, R, A)', 'Elle rembourse déjà la mise. Elle vaut mieux que quatre cartes vers une couleur.'],
  ['3rf', '3 cartes vers la royale', 'Moins fort qu’une paire haute, mais plus fort que quatre cartes vers une simple couleur.'],
  ['4fl', '4 cartes vers la couleur', '9 cartes sur 47 la complètent et elle paie 6. Mieux qu’une petite paire.'],
  ['lp', 'Petite paire (2 à 10)', 'Elle ne paie rien telle quelle, mais elle peut devenir brelan, full ou carré. Garde-la seule : pas de carte haute en plus.'],
  ['4st', '4 cartes vers une quinte ouverte', 'Ouverte des deux côtés, 8 cartes la complètent. Elle passe après une petite paire.'],
  ['2sh', '2 cartes hautes assorties', 'Deux chances de paire haute, plus une petite porte vers la couleur ou la royale.'],
  ['3sf', '3 cartes vers la quinte flush', 'Un tirage faible, mais meilleur que des cartes hautes dépareillées.'],
  ['2hi', '2 cartes hautes dépareillées', 'Si tu en as trois, garde les deux plus basses : elles laissent plus de quintes possibles.'],
  ['t+', '10 assorti avec V, D ou R', 'Exception : le 10 n’est pas une carte haute, mais assorti à une figure il garde la royale en vie.'],
  ['1hi', '1 carte haute', 'Rien d’autre à sauver : garde la carte haute et tire quatre cartes.'],
  ['none', 'Rien à garder', 'Cinq cartes neuves valent mieux qu’un faux espoir. Jette tout.'],
];
const HIGH = 9; // rang du valet
const combos = (n, k, f) => { const r = (s, c) => c.length === k ? f(c) : [...Array(n - s).keys()].some(i => r(s + i + 1, [...c, s + i])); return r(0, []); };
/** Applique la liste de priorités : { cat, mask }. */
export function classify(hand) {
  const R = hand.map(c => c >> 2), S = hand.map(c => c & 3), made = rank5(...hand);
  const bits = idx => idx.reduce((m, i) => m | 1 << i, 0), at = f => [0, 1, 2, 3, 4].filter(f);
  const count = r => R.filter(x => x === r).length;
  const find = (k, ok) => { let res = null; combos(5, k, c => ok(c) && ((res = c), true)); return res; };
  const suited = c => c.every(i => S[i] === S[c[0]]);
  const span = c => { const r = c.map(i => R[i]); if (new Set(r).size < r.length) return 99; const lo = r.map(x => x === 12 ? -1 : x); return Math.min(Math.max(...r) - Math.min(...r), Math.max(...lo) - Math.min(...lo)); };
  const hit = (cat, idx) => ({ cat, mask: bits(idx) });
  let c;
  if (made >= 8) return hit('pat', [0, 1, 2, 3, 4]);
  if (made === 7) return hit('pat', at(i => count(R[i]) === 4));
  if ((c = find(4, c => suited(c) && c.every(i => R[i] >= 8)))) return hit('4rf', c);
  if (made >= 4) return hit('made', [0, 1, 2, 3, 4]);
  if (made === 3) return hit('made', at(i => count(R[i]) === 3));
  if ((c = find(4, c => suited(c) && span(c) <= 4))) return hit('4sf', c);
  if (made === 2) return hit('2p', at(i => count(R[i]) === 2));
  if (made === 1) return hit('hp', at(i => count(R[i]) === 2));
  if ((c = find(3, c => suited(c) && c.every(i => R[i] >= 8)))) return hit('3rf', c);
  if ((c = find(4, suited))) return hit('4fl', c);
  if ((c = at(i => count(R[i]) === 2)).length) return hit('lp', c);
  if ((c = find(4, c => { const r = c.map(i => R[i]).sort((a, b) => a - b); return r[3] - r[0] === 3 && new Set(r).size === 4 && r[3] < 12; }))) return hit('4st', c);
  if ((c = find(2, c => suited(c) && c.every(i => R[i] >= HIGH)))) return hit('2sh', c);
  if ((c = find(3, c => suited(c) && span(c) <= 4))) return hit('3sf', c);
  const hi = at(i => R[i] >= HIGH).sort((a, b) => R[a] - R[b]);
  if (hi.length >= 2) return hit('2hi', hi.slice(0, 2));
  if ((c = find(2, c => suited(c) && c.some(i => R[i] === 8) && c.some(i => R[i] >= HIGH && R[i] < 12)))) return hit('t+', c);
  if (hi.length) return hit('1hi', hi);
  return hit('none', []);
}
export function dealHand(rng = Math.random) { const h = []; while (h.length < 5) { const c = Math.floor(rng() * 52); if (!h.includes(c)) h.push(c); } return h; }
/** Tire une main de la catégorie voulue où la règle simple coïncide avec l'optimum exact. */
export function handFor(cat, rng = Math.random) {
  for (;;) {
    const hand = dealHand(rng), k = classify(hand);
    if (k.cat !== cat) continue;
    const ev = solve(hand);
    if (Math.max(...ev) - ev[k.mask] < 1e-9) return { hand, ev, mask: k.mask };
  }
}
