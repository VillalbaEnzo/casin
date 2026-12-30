// Une main de Texas Hold'em no limit : blindes, enchères, tapis, pots annexes, abattage.
// Carte : { r: 0 (2) à 12 (As), s: 0 à 3 }.
export const HANDS = ['Carte haute', 'Paire', 'Deux paires', 'Brelan', 'Quinte', 'Couleur', 'Full', 'Carré', 'Quinte flush', 'Quinte flush royale'];

function score5(c) {
  const n = Array(13).fill(0); c.forEach(x => n[x.r]++);
  const order = [...n.keys()].filter(r => n[r]).sort((a, b) => n[b] - n[a] || b - a), top = n[order[0]];
  const flush = c.every(x => x.s === c[0].s), wheel = order.join() === '12,3,2,1,0';
  const straight = order.length === 5 && (wheel || order[0] - order[4] === 4), ranks = wheel ? [3] : order;
  const cat = straight && flush ? (ranks[0] === 12 ? 9 : 8) : top === 4 ? 7 : top === 3 && order.length === 2 ? 6 : flush ? 5 : straight ? 4 : top === 3 ? 3 : top === 2 ? (order.length === 3 ? 2 : 1) : 0;
  return cat * 13 ** 5 + [0, 1, 2, 3, 4].reduce((a, i) => a * 13 + (ranks[i] ?? 0), 0);
}
/** Meilleure main de cinq cartes parmi cinq à sept. */
export function best(cards) {
  let top = -1;
  const rec = (from, pick) => { if (pick.length === 5) { top = Math.max(top, score5(pick)); return; } for (let i = from; i <= cards.length - (5 - pick.length); i++) rec(i + 1, [...pick, cards[i]]); };
  rec(0, []);
  return { score: top, name: HANDS[Math.floor(top / 13 ** 5)] };
}
export function deck(rng) {
  const d = Array.from({ length: 52 }, (_, i) => ({ r: i >> 2, s: i & 3 }));
  for (let i = 51; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

export class Hand {
  /** players : [{ id, stack }] dans l'ordre des sièges ; button : index du bouton ; cards : paquet, pris par la fin. */
  constructor({ players, sb, bb, button, cards }) {
    const n = players.length;
    this.seats = players.map(p => ({ id: p.id, stack: p.stack, hole: [], bet: 0, total: 0, folded: false, acted: false }));
    this.deck = cards; this.bb = bb; this.button = button; this.board = []; this.street = 0; this.phase = 'play'; this.runout = false;
    this.sbAt = n === 2 ? button : (button + 1) % n; this.bbAt = (this.sbAt + 1) % n;
    this.pay(this.seats[this.sbAt], sb); this.pay(this.seats[this.bbAt], bb);
    this.current = bb; this.minRaise = bb;
    for (let k = 0; k < 2; k++) for (let i = 1; i <= n; i++) this.seats[(button + i) % n].hole.push(this.deck.pop());
    this.turn = this.bbAt; this.next();
  }
  pay(s, amount) { const a = Math.min(amount, s.stack); s.stack -= a; s.bet += a; s.total += a; }
  get live() { return this.seats.filter(s => !s.folded); }
  get pot() { return this.seats.reduce((n, s) => n + s.total, 0); }
  get seat() { return this.phase === 'play' && !this.runout ? this.seats[this.turn] : undefined; }
  options() {
    const s = this.seat; if (!s) return null;
    const call = Math.min(Math.max(0, this.current - s.bet), s.stack), max = s.bet + s.stack;
    // Un tapis trop court pour relancer ne rouvre pas les enchères de ceux qui ont déjà parlé.
    const raise = !s.acted && s.stack > call && this.live.some(x => x !== s && x.stack > 0);
    return { call, raise, min: Math.min(this.current + this.minRaise, max), max };
  }
  act(type, to) {
    const s = this.seat, o = this.options(); if (!s) return false;
    if (type === 'fold') s.folded = true;
    else if (type === 'call') this.pay(s, o.call);
    else if (type === 'raise') {
      if (!o.raise || !Number.isInteger(to) || to < o.min || to > o.max) return false;
      const by = to - this.current; this.pay(s, to - s.bet); this.current = to;
      if (by >= this.minRaise) { this.minRaise = by; this.seats.forEach(x => (x.acted = false)); }
    } else return false;
    s.acted = true; s.last = type === 'call' && !o.call ? 'check' : type;
    this.next(); return true;
  }
  /** Départ en cours de main : la main est jetée. */
  leave(id) {
    const s = this.seats.find(x => x.id === id); if (!s || s.folded || this.phase !== 'play') return;
    if (this.seat === s) { this.act('fold'); return; }
    s.folded = true; if (this.live.length === 1) this.finish();
  }
  next() {
    if (this.live.length === 1) return this.finish();
    const n = this.seats.length, movers = this.live.filter(s => s.stack > 0);
    const alone = movers.length === 1 && movers[0].bet >= Math.max(...this.live.filter(s => s !== movers[0]).map(s => s.bet));
    if (movers.length && !alone) for (let i = 1; i <= n; i++) {
      const at = (this.turn + i) % n, s = this.seats[at];
      if (!s.folded && s.stack > 0 && (!s.acted || s.bet < this.current)) { this.turn = at; return; }
    }
    this.seats.forEach(s => { s.bet = 0; s.acted = false; if (!s.folded) s.last = null; });
    this.current = 0; this.minRaise = this.bb;
    if (this.street === 3) return this.finish();
    if (movers.length <= 1) { this.runout = true; return; } // plus d'enchères : la table déroule le tableau
    this.deal(); this.turn = this.button; this.next();
  }
  deal() { this.street++; for (let i = this.street === 1 ? 3 : 1; i; i--) this.board.push(this.deck.pop()); }
  step() { if (this.phase !== 'play') return; if (this.street === 3) this.finish(); else this.deal(); }
  finish() {
    const live = this.live, n = this.seats.length; this.phase = 'done'; this.runout = false; this.shown = live.length > 1;
    if (this.shown) live.forEach(s => (s.best = best([...s.hole, ...this.board])));
    this.seats.forEach(s => (s.won = 0));
    const levels = [...new Set(live.map(s => s.total))].sort((a, b) => a - b); let prev = 0;
    levels.forEach((lvl, k) => {
      const cap = k === levels.length - 1 ? Infinity : lvl, pot = this.seats.reduce((a, s) => a + Math.min(s.total, cap) - Math.min(s.total, prev), 0);
      const inIt = live.filter(s => s.total >= lvl), top = this.shown ? Math.max(...inIt.map(s => s.best.score)) : 0;
      const win = this.shown ? inIt.filter(s => s.best.score === top) : inIt, share = Math.floor(pot / win.length); let rest = pot - share * win.length;
      // Les jetons indivisibles vont au premier gagnant à gauche du bouton.
      for (let i = 1; i <= n; i++) { const s = this.seats[(this.button + i) % n]; if (win.includes(s)) { s.won += share + (rest > 0 ? 1 : 0); rest--; } }
      prev = lvl;
    });
    this.seats.forEach(s => { s.stack += s.won; s.net = s.won - s.total; });
  }
}
