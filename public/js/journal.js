// Journal d'un joueur à une table : ses mains, et ses décisions comparées au tableau de l'entraînement.
// Tenu par le serveur aux tables à plusieurs, par le navigateur à la table libre.
import { ROWS, MOVES, advise, cellId, cellOf, cleanRules, evs, handValue, memo1, solveCell } from './engine/blackjack.js';
import { handName, upName } from './games/blackjack.js';

const cents = n => Math.round(n * 100) / 100, KINDS = 300, SHOWN = 40;
export class Journal {
  constructor(game) { Object.assign(this, { game, since: Date.now(), hands: 0, won: 0, lost: 0, net: 0, top: 0, low: 0, dec: 0, good: 0, cost: 0, late: 0, cut: 0, cells: {}, groups: {} }); this.kinds = new Map(); }
  hand(net) { this.hands++; if (net > 0) this.won++; if (net < 0) this.lost++; this.net = cents(this.net + net); this.top = Math.max(this.top, net); this.low = Math.min(this.low, net); }
  /** d : { item, group, title, did, best, memo, ok, cost }. `item` : case d'entraînement, ou null. */
  note(d) {
    if (!d) return; this.dec++; if (d.ok) this.good++; else this.cost += d.cost || 0;
    if (d.group) { const g = (this.groups[d.group] ??= [0, 0]); g[0]++; g[1] += +d.ok; }
    if (d.item?.startsWith('bj:')) { const c = (this.cells[d.item] ??= [0, 0]); c[0]++; c[1] += +d.ok; }
    const key = [d.item, d.title, d.did].join('|'), k = this.kinds.get(key);
    if (k) { k.n++; k.cost += d.cost || 0; } else if (this.kinds.size < KINDS) this.kinds.set(key, { ...d, cost: d.cost || 0, n: 1 });
  }
  report(more) {
    const { kinds, ...own } = this, all = [...kinds.values()].map(k => ({ ...k, cost: cents(k.cost) }));
    return { ...own, cost: cents(this.cost), cells: { ...this.cells }, groups: { ...this.groups }, until: Date.now(), ...more,
      errors: all.filter(k => !k.ok).sort((a, b) => b.cost - a.cost || b.n - a.n).slice(0, SHOWN), goods: all.filter(k => k.ok).sort((a, b) => b.n - a.n).slice(0, SHOWN) };
  }
}
/** Case du tableau pour cette main. Au-delà de deux cartes, seulement si la case donne le même coup. */
function cellFor(v, up, r, right) {
  const two = cellOf(v, up); if (two) return right === advise(v, up, r) ? two : null;
  const { total, soft } = handValue(v), k = soft ? 's' : 'h'; if (v.length < 3 || !ROWS[k].includes(total)) return null;
  const id = cellId(k, total, up); return solveCell(id, r) === right ? id : null;
}
export function judgeBj(v, up, settings, can, mv, bet) {
  const r = cleanRules(settings), right = advise(v, up, r, can), ev = evs(v, up, r, can), ok = mv === right;
  return { ok, item: cellFor(v, up, r, right), title: `${handName(v)} contre ${upName(up)}`, did: MOVES[mv], best: MOVES[right], memo: memo1(v, up, r), cost: ok ? 0 : Math.max(0, ev[right] - ev[mv]) * bet };
}
