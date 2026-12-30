// Blackjack à plusieurs : un sabot, un croupier, une ou plusieurs mains par joueur.
import { handValue } from '../../public/js/engine/blackjack.js';
import { makeShoe } from '../../public/js/engine/bjtable.js';

export const vals = cards => cards.map(c => c.v);
export const total = cards => handValue(vals(cards)).total;
const isBJ = c => c.length === 2 && total(c) === 21;
const cents = n => Math.round(n * 100) / 100;

export class BjTable {
  constructor(rng) { this.rng = rng; this.shoe = []; this.clear(); }
  clear() { this.phase = 'bet'; this.seats = []; this.dealer = []; this.turn = -1; this.hand = 0; }
  /** Sabot vide en pleine main : on remélange tout, sauf les cartes déjà sur la table. */
  refill() {
    if (this.shoe.length) return; this.shoe = makeShoe(this.rules.decks, this.rng); this.remixed = true;
    for (const c of [...this.dealer, ...this.seats.flatMap(s => s.hands.flatMap(h => h.cards))]) { const i = this.shoe.findIndex(x => x.r === c.r && x.s === c.s); if (i >= 0) this.shoe.splice(i, 1); }
  }
  draw() { this.refill(); return this.shoe.pop(); }
  /** Prochaine carte du sabot, sans la tirer. */
  top() { this.refill(); return this.shoe.at(-1); }
  /** bets : [{ id, bet, bank }], `bank` = jetons restants une fois la mise posée.
   *  `fresh` impose ou interdit le mélange ; `hold` distribue sans lancer la main, qui attend `go()`. */
  deal(rules, bets, { fresh, hold } = {}) {
    const changed = this.rules?.decks !== rules.decks; this.rules = { ...rules };
    this.shuffled = changed || (fresh ?? this.shoe.length < Math.max(rules.decks * 13, bets.length * 6 + 10));
    if (this.shuffled) this.shoe = makeShoe(rules.decks, this.rng);
    this.seats = []; this.dealer = [];
    this.seats = bets.map(b => ({ id: b.id, bank: b.bank, payout: 0, net: 0, hands: [{ cards: [this.draw()], bet: b.bet }] }));
    this.dealer = [this.draw()];
    for (const s of this.seats) s.hands[0].cards.push(this.draw());
    if (!rules.enhc) this.dealer.push(this.draw());
    this.phase = 'held'; this.turn = -1; if (!hold) this.go();
    return this;
  }
  go() { this.phase = 'play'; this.turn = 0; this.hand = 0; if (isBJ(this.dealer)) this.finish(); else this.next(); }
  get seat() { return this.phase === 'play' ? this.seats[this.turn] : undefined; }
  get cur() { return this.seat?.hands[this.hand]; }
  get up() { return this.dealer[0].v; }
  can() {
    const h = this.cur; if (!h) return {};
    const two = h.cards.length === 2, rich = this.seat.bank >= h.bet, n = this.seat.hands.length;
    return { H: true, S: true, D: two && rich, P: two && rich && h.cards[0].v === h.cards[1].v && n < 4, R: two && n === 1 && this.rules.surr };
  }
  act(mv) {
    if (!Object.hasOwn(this.can(), mv) || !this.can()[mv]) return false;
    const s = this.seat, h = this.cur;
    if (mv === 'S') h.done = true;
    if (mv === 'R') h.done = h.surrendered = true;
    if (mv === 'H') h.cards.push(this.draw());
    if (mv === 'D') { s.bank -= h.bet; h.bet *= 2; h.doubled = h.done = true; h.cards.push(this.draw()); }
    if (mv === 'P') {
      s.bank -= h.bet; const [a, b] = h.cards, ace = a.v === 11; // As séparés : une seule carte chacun
      s.hands.splice(this.hand, 1, ...[a, b].map(c => ({ cards: [c, this.draw()], bet: h.bet, split: true, done: ace })));
    }
    this.next(); return true;
  }
  /** Le joueur quitte la table : ses mains restent telles quelles. */
  leave(id) {
    const s = this.seats.find(x => x.id === id); if (!s || !['play', 'held'].includes(this.phase)) return;
    s.hands.forEach(h => (h.done = true)); if (this.phase === 'play') this.next();
  }
  next() {
    for (; this.turn < this.seats.length; this.turn++, this.hand = 0)
      for (; this.hand < this.seat.hands.length; this.hand++) {
        const h = this.cur; if (total(h.cards) >= 21) h.done = true;
        if (!h.done) return;
      }
    this.finish();
  }
  finish() {
    this.phase = 'done'; this.turn = -1;
    const all = this.seats.flatMap(s => s.hands), natural = h => !h.split && isBJ(h.cards);
    const live = all.filter(h => !h.surrendered && total(h.cards) <= 21);
    if (this.dealer.length === 1 && live.length) this.dealer.push(this.draw());
    if (live.some(h => !natural(h))) for (;;) {
      const d = handValue(vals(this.dealer));
      if (d.total > 17 || (d.total === 17 && !(d.soft && this.rules.h17))) break;
      this.dealer.push(this.draw());
    }
    const dBJ = isBJ(this.dealer), d = total(this.dealer);
    for (const s of this.seats) {
      for (const h of s.hands) {
        const t = total(h.cards), nat = natural(h);
        const [result, net] = h.surrendered ? ['Abandon', -h.bet / 2] : t > 21 ? ['Sauté', -h.bet]
          : nat && dBJ ? ['Égalité', 0] : nat ? ['Blackjack !', h.bet * this.rules.pays] : dBJ ? ['Blackjack du croupier', -h.bet]
          : d > 21 ? ['Le croupier saute', h.bet] : t > d ? ['Gagné', h.bet] : t < d ? ['Perdu', -h.bet] : ['Égalité', 0];
        Object.assign(h, { result, net: cents(net) }); s.net = cents(s.net + net); s.payout = cents(s.payout + h.bet + net);
      }
    }
  }
}
