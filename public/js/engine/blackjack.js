// Moteur de blackjack : table de stratégie de base + espérance (EV) de chaque coup.
// Cartes : 2..10 (10 = bûche), 11 = As. Règles : { h17, surr, enhc }
//   h17  : le croupier tire sur 17 souple
//   surr : abandon autorisé
//   enhc : pas de carte cachée (usage européen) - un blackjack du croupier rafle aussi doubles et splits
export const UPS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
export const MOVES = { H: 'Tirer', S: 'Rester', D: 'Doubler', P: 'Séparer', R: 'Abandonner' };
export const PRESETS = {
  classic: { name: 'Classique', desc: 'Croupier reste à 17, abandon autorisé. Les règles de ton entraîneur d’origine.', rules: { h17: false, surr: true, enhc: false } },
  france: { name: 'Casino français', desc: 'Croupier reste à 17, pas de carte cachée, pas d’abandon.', rules: { h17: false, surr: false, enhc: true } },
  vegas: { name: 'Las Vegas', desc: 'Croupier tire à 17 souple, carte cachée vérifiée, abandon autorisé.', rules: { h17: true, surr: true, enhc: false } },
};
export const cleanRules = r => ({ h17: !!r?.h17, enhc: !!r?.enhc, surr: !!r?.surr && !r?.enhc });

export function handValue(cards) {
  let total = 0, aces = 0;
  for (const c of cards) { total += c; if (c === 11) aces++; }
  while (total > 21 && aces) { total -= 10; aces--; }
  return { total, soft: aces > 0 };
}

// ---------- Table de stratégie (4 à 8 jeux, double après séparation) ----------
// Codes : Dh = doubler sinon tirer, Ds = doubler sinon rester, Rh/Rs/Rp = abandonner sinon tirer/rester/séparer
function pairCode(v, up, r) {
  if (r.enhc && up >= 10) return v === 11 && up === 10 ? 'P' : null;
  switch (v) {
    case 11: return 'P';
    case 10: case 5: return null;
    case 9: return up === 7 || up >= 10 ? null : 'P';
    case 8: return r.h17 && r.surr && up === 11 ? 'Rp' : 'P';
    case 4: return up === 5 || up === 6 ? 'P' : null;
    case 6: return up <= 6 ? 'P' : null;
    default: return up <= 7 ? 'P' : null; // 2, 3, 7
  }
}
function softCode(t, up, r) {
  const btw = (a, b) => up >= a && up <= b;
  if (t >= 20) return 'S';
  if (t === 19) return r.h17 && up === 6 ? 'Ds' : 'S';
  if (t === 18) return btw(r.h17 ? 2 : 3, 6) ? 'Ds' : up <= 8 ? 'S' : 'H';
  if (t === 17) return btw(3, 6) ? 'Dh' : 'H';
  if (t >= 15) return btw(4, 6) ? 'Dh' : 'H';
  if (t >= 13) return btw(5, 6) ? 'Dh' : 'H';
  return 'H';
}
function hardCode(t, up, r) {
  if (t >= 18) return 'S';
  if (t === 17) return r.h17 && up === 11 ? 'Rs' : 'S';
  if (t === 16) return up <= 6 ? 'S' : up >= 9 ? 'Rh' : 'H';
  if (t === 15) return up <= 6 ? 'S' : up === 10 || (r.h17 && up === 11) ? 'Rh' : 'H';
  if (t >= 13) return up <= 6 ? 'S' : 'H';
  if (t === 12) return up >= 4 && up <= 6 ? 'S' : 'H';
  if (t === 11) return (r.enhc ? up <= 9 : r.h17 || up <= 10) ? 'Dh' : 'H';
  if (t === 10) return up <= 9 ? 'Dh' : 'H';
  if (t === 9) return up >= 3 && up <= 6 ? 'Dh' : 'H';
  return 'H';
}

/** Meilleur coup pour une main de n'importe quelle taille. `can` limite les actions possibles. */
export function advise(cards, up, rules, can = {}) {
  const two = cards.length === 2;
  const canD = two && can.D !== false, canR = two && rules.surr && can.R !== false;
  const canP = two && cards[0] === cards[1] && can.P !== false;
  const { total, soft } = handValue(cards);
  let code = canP ? pairCode(cards[0], up, rules) : null;
  code ??= soft ? softCode(total, up, rules) : hardCode(total, up, rules);
  if (code[0] === 'D') return canD ? 'D' : code[1].toUpperCase();
  if (code[0] === 'R') return canR ? 'R' : code[1].toUpperCase();
  return code;
}

// ---------- Espérance de gain (sabot infini, très proche de 6-8 jeux) ----------
const P = c => (c === 10 ? 4 / 13 : 1 / 13);
const add = (t, s, c) => {
  let total = t + c, aces = (s ? 1 : 0) + (c === 11 ? 1 : 0);
  while (total > 21 && aces) { total -= 10; aces--; }
  return [total, aces > 0];
};
const memo = new Map();
const cached = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };

/** Distribution finale du croupier : { 17..21, bust, bj } */
export function dealerDist(up, rules) {
  return cached(`d${up}${+rules.h17}${+rules.enhc}`, () => {
    const out = { 17: 0, 18: 0, 19: 0, 20: 0, 21: 0, bust: 0, bj: 0 };
    const play = (t, s, p) => {
      if (t > 21) { out.bust += p; return; }
      if (t > 17 || (t === 17 && !(s && rules.h17))) { out[t] += p; return; }
      for (const c of UPS) { const [a, b] = add(t, s, c); play(a, b, p * P(c)); }
    };
    const bjCard = up === 11 ? 10 : up === 10 ? 11 : 0;
    const norm = bjCard && !rules.enhc ? 1 - P(bjCard) : 1; // carte cachée vérifiée : pas de blackjack en face
    for (const c of UPS) {
      if (c === bjCard) { if (rules.enhc) out.bj += P(c); continue; }
      const [a, b] = add(up, up === 11, c); play(a, b, P(c) / norm);
    }
    return out;
  });
}
const rk = r => `${+r.h17}${+r.enhc}`;
function evStand(t, up, r) {
  if (t > 21) return -1;
  const d = dealerDist(up, r); let ev = d.bust - d.bj;
  for (let x = 17; x <= 21; x++) ev += t > x ? d[x] : t < x ? -d[x] : 0;
  return ev;
}
function evHit(t, s, up, r) {
  return cached(`h${t}${s}${up}${rk(r)}`, () => UPS.reduce((ev, c) => {
    const [a, b] = add(t, s, c);
    return ev + P(c) * (a > 21 ? -1 : Math.max(evStand(a, up, r), evHit(a, b, up, r)));
  }, 0));
}
const evDouble = (t, s, up, r) => 2 * UPS.reduce((ev, c) => ev + P(c) * evStand(add(t, s, c)[0], up, r), 0);
function evSplit(v, up, r) {
  return cached(`p${v}${up}${rk(r)}`, () => 2 * UPS.reduce((ev, c) => {
    const [t, s] = add(v, v === 11, c);
    const e = v === 11 ? evStand(t, up, r) : Math.max(evStand(t, up, r), evHit(t, s, up, r), evDouble(t, s, up, r));
    return ev + P(c) * e;
  }, 0));
}
/** EV de chaque action possible, en unités de mise. */
export function evs(cards, up, rules, can = {}) {
  const { total: t, soft: s } = handValue(cards), two = cards.length === 2;
  const out = { H: evHit(t, s, up, rules), S: evStand(t, up, rules) };
  if (two && can.D !== false) out.D = evDouble(t, s, up, rules);
  if (two && cards[0] === cards[1] && can.P !== false) out.P = evSplit(cards[0], up, rules);
  if (two && rules.surr && can.R !== false) out.R = -0.5;
  return out;
}
export const bustChance = total => UPS.reduce((p, c) => p + (add(total, false, c === 11 ? 1 : c)[0] > 21 ? P(c) : 0), 0);

// ---------- Cases de la table (unités d'apprentissage) ----------
export const ROWS = {
  h: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17],
  s: [13, 14, 15, 16, 17, 18, 19, 20],
  p: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};
export const upLabel = u => (u === 11 ? 'A' : String(u));
export const rowLabel = (k, v) => (k === 'h' ? String(v) : k === 's' ? `A,${v - 11}` : `${upLabel(v)},${upLabel(v)}`);
export const cellId = (k, v, up) => `bj:${k}:${v}:${up}`;
export const parseCell = id => { const [, k, v, up] = id.split(':'); return { k, v: +v, up: +up }; };
export const allCells = () => Object.entries(ROWS).flatMap(([k, vs]) => vs.flatMap(v => UPS.map(u => cellId(k, v, u))));
/** Une composition de cartes pour la case (aléatoire si plusieurs existent). */
export function cardsFor(k, v, rng = Math.random) {
  if (k === 'p') return [v, v];
  if (k === 's') return rng() < 0.5 ? [11, v - 11] : [v - 11, 11];
  const opts = [];
  for (let a = 2; a <= 10; a++) { const b = v - a; if (b >= 2 && b <= 10 && a !== b) opts.push([a, b]); }
  return opts[Math.floor(rng() * opts.length)];
}
export const solveCell = (id, rules) => { const { k, v, up } = parseCell(id); return advise(cardsFor(k, v, () => 0), up, rules); };
/** Case correspondant à une main réelle de deux cartes (null si triviale). */
export function cellOf(cards, up) {
  if (cards.length !== 2) return null;
  const { total, soft } = handValue(cards);
  const k = cards[0] === cards[1] ? 'p' : soft ? 's' : 'h', v = k === 'p' ? cards[0] : total;
  return ROWS[k].includes(v) ? cellId(k, v, up) : null;
}

// ---------- Explications ----------
const pct = x => Math.round(x * 100) + ' %';
export function explain(cards, up, rules, mv = advise(cards, up, rules)) {
  const { total: t, soft } = handValue(cards), u = up === 11 ? 'un As' : `un ${up}`;
  const pair = cards.length === 2 && cards[0] === cards[1] ? cards[0] : 0;
  const bust = pct(dealerDist(up, rules).bust), noHole = rules.enhc && up >= 10;
  if (mv === 'P') {
    if (pair === 11) return 'Deux As ensemble font un pauvre 12. Séparés, chacun démarre à 11, la meilleure base du jeu.';
    if (pair === 8) return 'Garder 8,8, c’est jouer 16, la pire main du jeu. Séparer donne deux départs à 8 : pas glorieux, mais bien moins cher.';
    if (pair === 9) return `18 ne suffit pas à battre ${u} assez souvent. Deux mains qui partent de 9 rapportent plus.`;
    if (pair === 4) return 'Le croupier est au plus mal avec 5 ou 6. Séparer les 4 te donne deux occasions de doubler ensuite.';
    return `Le croupier montre ${u} : tu transformes ${pair * 2 === 14 ? 'un vilain 14' : `un ${pair * 2} moyen`} en deux mains contre une carte peu menaçante.`;
  }
  if (mv === 'R') return `Avec ${t} contre ${u}, tu perds plus de trois fois sur quatre si tu joues. Rendre la moitié de la mise coûte moins cher que la jouer.`;
  if (mv === 'D') {
    if (soft) return `Une carte ne peut pas te faire sauter, et le croupier saute ${bust} du temps avec ${u}. C’est le moment d’augmenter la mise.`;
    return `${t} contre ${u} : tu as l’avantage. Près d’une carte sur trois vaut 10 et te propulse à ${t + 10}. On mise plus quand on est favori.`;
  }
  if (mv === 'S') {
    if (pair === 10) return 'Tu as déjà 20. Seul un 21 te bat : casser cette main revient à jeter de l’argent.';
    if (pair === 9) return up === 7 ? 'Avec un 7, le croupier finit souvent à 17. Ton 18 est déjà devant : garde-le.' : `Contre ${u}, séparer mettrait deux mises en danger. Ton 18 limite la casse.`;
    if (soft) return t === 18 ? `18 tient tête à ${u}. Tirer abîmerait la main plus souvent qu’il ne l’améliorerait.` : `${t} est une main forte. Aucune raison d’y toucher.`;
    if (t >= 17) return `À ${t}, tirer te ferait sauter ${pct(bustChance(t))} du temps. Même quand 17 paraît faible, rester perd moins.`;
    return `Le croupier saute ${bust} du temps avec ${u}. Toi, en tirant, tu risques de sauter le premier (${pct(bustChance(t))}). Laisse-le prendre le risque.`;
  }
  // Tirer
  if (noHole && (pair === 8 || pair === 11 || t === 11 || t === 10)) return `Sans carte cachée, le croupier peut encore révéler un blackjack avec ${u} et rafler toutes tes mises. On n’engage pas un jeton de plus : on tire.`;
  if (pair === 5 || (t === 10 && !soft)) return `10 est un bon départ, mais ${u} est trop fort pour doubler. Tu tires, sans engager plus.`;
  if (soft && t === 18) return `Contre ${u}, 18 est perdant sur la durée. L’As te protège : une carte ne peut pas te faire sauter, donc tente mieux.`;
  if (soft) return 'Main souple : l’As peut redescendre à 1, aucune carte ne te fait sauter. Tirer est gratuit, profites-en.';
  if (t === 12 && up <= 3) return `Le piège classique. Seul un 10 te fait sauter (${pct(bustChance(12))}), et ${u} saute un peu moins souvent que 4, 5 ou 6. Tirer coûte légèrement moins cher.`;
  if (t >= 12) return `Avec ${u}, le croupier finit à 17 ou plus la plupart du temps (il ne saute que ${bust}). Rester sur ${t}, c’est attendre de perdre : il faut tirer.`;
  if (t === 11) return 'Avec un As, le croupier est trop bien placé pour que tu doubles. Tu tires normalement.';
  if (t === 9) return `9 ne se double que contre 3 à 6. Contre ${u}, contente-toi de tirer.`;
  return `À ${t}, aucune carte ne peut te faire sauter. Tirer ne présente aucun risque.`;
}
/** Le réflexe à retenir, en une phrase. */
export function memo1(cards, up, rules) {
  const { total: t, soft } = handValue(cards), pair = cards.length === 2 && cards[0] === cards[1] ? cards[0] : 0;
  if (rules.enhc && up >= 10 && (pair === 8 || pair === 11 || (!soft && (t === 10 || t === 11)))) return 'Sans carte cachée : jamais de mise en plus contre 10 ou As (sauf séparer les As contre 10).';
  if (pair === 11 || pair === 8) return 'As et 8 : on sépare toujours.';
  if (pair === 10 || pair === 5) return '10 et 5 : on ne sépare jamais.';
  if (pair === 2 || pair === 3 || pair === 7) return '2, 3 et 7 : on sépare jusqu’au 7.';
  if (pair === 6) return '6,6 : on sépare jusqu’au 6.';
  if (pair === 4) return '4,4 : seulement contre 5 et 6.';
  if (pair === 9) return '9,9 : on sépare contre 2 à 9, sauf le 7.';
  if (soft) {
    if (t >= 19) return 'A,8 et A,9 : on ne touche à rien.' + (rules.h17 ? ' (Exception : A,8 contre 6 se double.)' : '');
    if (t === 18) return 'A,7 : double contre les faibles, reste contre 7-8, tire contre 9-10-As.';
    if (t === 17) return 'A,6 : double de 3 à 6, sinon tire. Ne jamais rester.';
    return t >= 15 ? 'A,4 et A,5 : double de 4 à 6, sinon tire.' : 'A,2 et A,3 : double contre 5-6, sinon tire.';
  }
  if (t >= 17) return '17 et plus : on reste.';
  if (t === 16) return '16 : reste contre 2-6' + (rules.surr ? ', abandonne contre 9-10-As, tire contre 7-8.' : ', tire contre 7 et plus.');
  if (t === 15) return '15 : reste contre 2-6' + (rules.surr ? `, abandonne contre 10${rules.h17 ? ' et As' : ''}, tire sinon.` : ', tire contre 7 et plus.');
  if (t >= 13) return '13 et 14 : reste contre 2-6, tire sinon.';
  if (t === 12) return '12 : reste contre 4-5-6 seulement.';
  if (t === 11) return rules.enhc ? '11 : double contre 2 à 9.' : rules.h17 ? '11 : double toujours.' : '11 : double contre tout, sauf l’As.';
  if (t === 10) return '10 : double contre 2 à 9.';
  if (t === 9) return '9 : double contre 3 à 6.';
  return '8 et moins : on tire toujours.';
}

// ---------- « Pourquoi » : la raison derrière le coup ----------
export const REASONS = {
  weak: 'Le croupier est faible : je le laisse sauter',
  strong: 'Le croupier est fort : je dois améliorer ma main',
  made: 'Ma main est déjà faite : je la garde',
  press: 'J’ai l’avantage : j’augmente ma mise',
  split: 'Deux mains valent mieux que celle-ci',
  improve: 'Je ne peux pas sauter : je tire sans risque',
  cut: 'La main est presque perdue : je limite la casse',
};
export function reasonOf(cards, up, rules) {
  const mv = advise(cards, up, rules), { total, soft } = handValue(cards);
  if (mv === 'D') return 'press';
  if (mv === 'P') return 'split';
  if (mv === 'R') return 'cut';
  if (mv === 'S') return total >= 17 ? 'made' : 'weak';
  if (soft || total <= 11) return 'improve';
  return up >= 7 ? 'strong' : null; // 12 contre 2-3 : cas limite, hors exercice
}
