// Une vraie table de blackjack : sabot de 6 jeux, séparations, doubles, règlement.
import { handValue } from './blackjack.js';

const isBJ = c => c.length === 2 && handValue(c).total === 21;
export function makeShoe(decks = 6, rng = Math.random) {
  const s = [];
  for (let d = 0; d < decks; d++) for (let suit = 0; suit < 4; suit++) for (let r = 1; r <= 13; r++) s.push({ r, s: suit, v: r === 1 ? 11 : Math.min(r, 10) });
  for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; }
  return s;
}
export class Table {
  constructor(rules, rng = Math.random) { this.rules = rules; this.rng = rng; this.shoe = makeShoe(6, rng); this.phase = 'bet'; this.hands = []; this.dealer = []; }
  draw() { return this.shoe.pop(); }
  /** `bank` = jetons disponibles une fois la mise initiale posée. */
  deal(bet, bank) {
    this.shuffled = this.shoe.length < 78;
    if (this.shuffled) this.shoe = makeShoe(6, this.rng);
    const c = [this.draw(), this.draw(), this.draw()];
    this.bank = bank; this.active = 0; this.phase = 'play';
    this.hands = [{ cards: [c[0], c[2]], bet }];
    this.dealer = this.rules.enhc ? [c[1]] : [c[1], this.draw()];
    const dealerBJ = !this.rules.enhc && c[1].v >= 10 && isBJ(this.vals(this.dealer));
    if (dealerBJ || isBJ(this.vals(this.hands[0].cards))) this.finish();
    return this;
  }
  vals(cards) { return cards.map(c => c.v); }
  get hand() { return this.hands[this.active]; }
  get up() { return this.dealer[0].v; }
  can() {
    const h = this.hand; if (this.phase !== 'play' || !h) return {};
    const two = h.cards.length === 2, rich = this.bank >= h.bet;
    return { H: true, S: true, D: two && rich, P: two && rich && h.cards[0].v === h.cards[1].v && this.hands.length < 4, R: two && this.hands.length === 1 && this.rules.surr };
  }
  act(mv) {
    if (!this.can()[mv]) throw new Error('Action impossible : ' + mv);
    const h = this.hand;
    if (mv === 'S') h.done = true;
    if (mv === 'R') h.done = h.surrendered = true;
    if (mv === 'H') h.cards.push(this.draw());
    if (mv === 'D') { this.bank -= h.bet; h.bet *= 2; h.doubled = h.done = true; h.cards.push(this.draw()); }
    if (mv === 'P') {
      this.bank -= h.bet;
      const [a, b] = h.cards, ace = a.v === 11;
      this.hands.splice(this.active, 1, { cards: [a, this.draw()], bet: h.bet, split: true, done: ace }, { cards: [b, this.draw()], bet: h.bet, split: true, done: ace });
    }
    this.advance();
    return this;
  }
  advance() {
    while (this.active < this.hands.length) {
      const h = this.hand;
      if (handValue(this.vals(h.cards)).total >= 21) h.done = true;
      if (!h.done) return;
      this.active++;
    }
    this.finish();
  }
  finish() {
    this.phase = 'done'; this.active = -1;
    const natural = this.hands.length === 1 && !this.hands[0].split && isBJ(this.vals(this.hands[0].cards));
    const live = this.hands.some(h => !h.surrendered && handValue(this.vals(h.cards)).total <= 21);
    if (this.dealer.length === 1 && live) this.dealer.push(this.draw());
    if (live && !natural) for (;;) {
      const d = handValue(this.vals(this.dealer));
      if (d.total > 17 || (d.total === 17 && !(d.soft && this.rules.h17))) break;
      this.dealer.push(this.draw());
    }
    const dBJ = isBJ(this.vals(this.dealer)), d = handValue(this.vals(this.dealer)).total;
    this.net = 0;
    for (const h of this.hands) {
      const t = handValue(this.vals(h.cards)).total;
      const [result, net] = h.surrendered ? ['Abandon', -h.bet / 2] : t > 21 ? ['Sauté', -h.bet]
        : natural && dBJ ? ['Égalité', 0] : natural ? ['Blackjack !', h.bet * 1.5] : dBJ ? ['Blackjack du croupier', -h.bet]
        : d > 21 ? ['Le croupier saute', h.bet] : t > d ? ['Gagné', h.bet] : t < d ? ['Perdu', -h.bet] : ['Égalité', 0];
      Object.assign(h, { result, net }); this.net += net;
    }
  }
}
