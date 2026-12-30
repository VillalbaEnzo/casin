// Décisions de hold'em comparables au tableau de l'entraînement : ouvrir avant le tableau, et suivre ou non avec un tirage.
// Tout le reste dépend trop des adversaires pour être noté juste ou faux : on n'en dit rien.
import { DRAWS, POSITIONS, RANGES, RANKS, countOuts, family, hitChance, isBorder } from '../../public/js/engine/holdem.js';
import { HANDS, best } from './holdem.js';

const DEEP = 20, CLEAR = 0.04; // tapis minimum en grosses blindes ; écart sous lequel suivre ou passer se valent
const DID = { raise: 'Relancer', call: 'Suivre', fold: 'Passer' }, pct = x => (x * 100).toFixed(1).replace('.', ',').replace(',0', '') + ' %';
const FR = { T: '10', J: 'V', Q: 'D', K: 'R' }, fr = c => FR[c] || c;

export function openSpot(h) {
  const s = h.seat, i = h.turn; if (h.street || i === h.bbAt || h.current !== h.bb || s.stack + s.bet < DEEP * h.bb) return null;
  if (h.seats.some((x, j) => j !== i && !x.folded && (x.acted || (x.bet && j !== h.sbAt && j !== h.bbAt)))) return null; // quelqu'un est déjà entré
  return { pos: { 1: 'SB', 2: 'BTN', 3: 'CO', 4: 'HJ' }[h.live.length - 1] || 'UTG' };
}
export function drawOf(hole, board) {
  const cards = [...hole, ...board]; if (board.length < 3 || board.length > 4 || best(cards).name !== HANDS[0]) return null;
  const n = [0, 0, 0, 0], own = [0, 0, 0, 0]; cards.forEach(c => n[c.s]++); hole.forEach(c => own[c.s]++);
  const f = n.findIndex(x => x === 4); if (f >= 0 && own[f] < 2) return null; // couleur surtout au tableau : tirage douteux
  if (countOuts('oesd', board).length) return null;
  const st = countOuts('oesd', cards).length, key = f >= 0 ? (st >= 8 ? 'combo' : st ? 'gutfl' : 'flush') : st >= 8 ? 'oesd' : st ? 'gut' : null;
  return key && { key, outs: countOuts(key, cards).length };
}
/** À appeler avant de jouer le coup. Renvoie null si le tableau n'a rien à en dire. */
export function judgeHe(h, act) {
  const s = h.seat, o = h.options(); if (!s) return null;
  if (act === 'fold' && !o.call) return { ok: false, item: null, title: 'Passer alors que la parole est gratuite', did: DID.fold, best: 'Parole', memo: 'Voir la carte suivante ne coûte rien : on ne passe jamais ici.', cost: 0 };
  const open = openSpot(h);
  if (open) {
    const [a, b] = [...s.hole].sort((x, y) => y.r - x.r), hand = RANKS[a.r] + RANKS[b.r] + (a.r === b.r ? '' : a.s === b.s ? 's' : 'o'), right = RANGES[open.pos].has(hand) ? 'raise' : 'fold';
    const name = a.r === b.r ? `Paire de ${fr(hand[0])}` : `${fr(hand[0])}-${fr(hand[1])} ${a.s === b.s ? 'assortis' : 'dépareillés'}`;
    return { ok: act === right, group: 'pf', item: `he:pf:${open.pos}:${family(hand)}`, title: `${name}, ${POSITIONS[open.pos].toLowerCase()}`, did: act === 'call' ? 'Suivre la blinde' : DID[act], best: DID[right], cost: 0,
      memo: (right === 'raise' ? 'Premier à entrer, cette main se relance.' : 'Trop faible pour entrer le premier à cette place.') + (isBorder(hand, open.pos) ? ' C’est une main frontière : l’écart est faible.' : '') };
  }
  if (!o.call || act === 'raise') return null;
  const d = drawOf(s.hole, h.board); if (!d) return null;
  // Deux cartes à venir ne comptent que si plus personne ne peut miser ensuite.
  const last = o.call === s.stack || h.live.every(x => x === s || !x.stack), cards = h.board.length === 3 && last ? 2 : 1, p = hitChance(d.outs, cards);
  const reach = s.total + o.call, pot = h.seats.reduce((n, x) => n + Math.min(x.total, reach), 0), price = o.call / (pot + o.call); if (Math.abs(p - price) < CLEAR) return null;
  const right = p > price ? 'call' : 'fold', ok = act === right;
  return { ok, group: 'odds', item: `he:odds:${d.key}`, title: `${DRAWS[d.key].name} : ${o.call} à payer pour un pot de ${pot}`, did: DID[act], best: DID[right], cost: ok ? 0 : Math.abs(p * (pot + o.call) - o.call),
    memo: `${pct(p)} de chances de toucher ${cards === 2 ? 'en deux cartes' : 'à la prochaine carte'}, pour un prix de ${pct(price)}.` };
}
