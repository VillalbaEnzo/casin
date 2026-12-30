import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRoom } from '../server/game/room.js';
import { cleanSettings } from '../public/js/engine/tables.js';
import { BAR } from '../public/js/engine/ardoise.js';

const fake = () => { const got = []; return { got, seat: {}, push: m => got.push(m), last: t => got.filter(m => m.t === t).at(-1) }; };
const V = (v, s = 0) => ({ v, r: v === 11 ? 1 : v, s });
const opened = []; test.after(() => opened.forEach(r => r.close()));
function table(n = 3, settings = {}, bots = 0) {
  const r = makeRoom('AAAAA', 'ardoise', { bar: false, surr: false, limit: 3, ...settings }); opened.push(r);
  const ps = Array.from({ length: n }, (_, i) => { const p = r.add('Joueur' + i); p.w = fake(); r.connect(p, p.w); return p; });
  r.addBots(bots, 3); r.admin(ps[0], { do: 'start' }); return { r, ps };
}
/** Une main au sabot truqué : une carte par joueur, une au croupier, puis une à chacun et la cachée. */
function hand(r, ps, bets, cards, moves = {}) {
  const deal = r.t.deal.bind(r.t); r.t.deal = (s, b) => { r.t.rules = { ...s }; r.t.shoe = [...Array.from({ length: 60 }, () => V(5)), ...[...cards].reverse()]; r.t.deal = deal; return deal(s, b, { fresh: false }); };
  ps.forEach((p, i) => r.handle(p, { t: 'bet', amount: bets[i] }));
  while (r.phase === 'play') { const p = ps.find(x => x.id === r.t.seat.id); r.handle(p, { t: 'move', move: moves[p.name]?.shift() || 'S' }); }
  for (let i = 0; i < 20 && r.phase === 'dealer'; i++) r.reveal(); assert.equal(r.phase, 'result');
}
const next = (r, ps) => ps.forEach(p => r.handle(p, { t: 'next' }));

test('ardoise : réglages bornés, sans jetons', () => {
  const s = cleanSettings('ardoise', { limit: 50, cap: 99, every: 1, surr: true, chips: 5, min: 10, bar: false });
  assert.deepEqual([s.min, s.limit, s.cap, s.every, s.surr, s.chips, s.bar, s.pays], [2, 4, 4, 4, true, 1000, false, 1]);
  const { r, ps } = table(2); assert.throws(() => r.handle(ps[0], { t: 'admin', do: 'chips', id: 'all', chips: 5 }), /sans jetons/); assert.throws(() => r.handle(ps[0], { t: 'bet', amount: 4 }), /entre 1 et 3/);
});
test('ardoise : perdu noté, gagné effacé ou envoyé, au choix du gagnant', () => {
  const { r, ps } = table(3), [a, b, c] = ps; a.slate = 5;
  hand(r, ps, [2, 3, 1], [V(10), V(10), V(10), V(10), V(10), V(7), V(10), V(8)]); // 20 gagne, 17 perd, 20 gagne contre 18
  assert.deepEqual([a.slate, b.slate, c.slate], [5, 3, 0]); assert.equal(r.view(a).table.win, 2); assert.equal(r.view(b).table.win, 0); assert.ok(r.view(b).left > 20e3);
  assert.throws(() => r.handle(b, { t: 'pay', to: a.id }), /Rien/); assert.throws(() => r.handle(a, { t: 'pay', to: a.id }), /Choisis/);
  r.handle(a, { t: 'pay', to: 'me' }); r.handle(c, { t: 'pay', to: b.id }); assert.deepEqual([a.slate, b.slate, c.slate], [3, 4, 0]); assert.equal(c.sent, 1);
  assert.throws(() => r.handle(a, { t: 'pay', to: b.id }), /Rien/); assert.deepEqual(r.view(b).table.feed.map(e => [e.do, e.n]), [['efface', 2], ['envoie', 1]]);
  next(r, ps); assert.equal(r.phase, 'bet'); assert.throws(() => r.handle(a, { t: 'pay', to: b.id }), /Trop tard/);
});
test('ardoise : blackjack, croupier qui saute, main doublée, choix oublié', () => {
  const { r, ps } = table(2), [a, b] = ps; a.slate = 7; b.slate = 4;
  hand(r, ps, [1, 2], [V(11), V(6), V(6), V(10), V(5), V(10), V(10), V(10)], { Joueur1: ['D'] }); // a : blackjack ; b double 11 et fait 21 ; le croupier saute
  assert.deepEqual([a.slate, a.wins, b.slate, b.wins], [0, [], 3, [4]]);
  assert.equal(r.view(a).table.gift, 1); assert.throws(() => r.handle(a, { t: 'pay', to: 'me' }), /distribue/); next(r, ps); assert.deepEqual([a.gift, a.sent, b.slate], [0, 1, 0]); // sans choix, le blackjack part au hasard et le gain efface
  hand(r, ps, [1, 1], [V(11), V(10), V(10), V(10), V(10), V(9)]); assert.deepEqual([a.wins, a.gift], [[], 1]); b.guard = true; assert.equal(r.view(a).table.gift, 0); // personne à viser : rien à distribuer
});
test('ardoise : avec l’abandon, on mise deux par deux et la moitié tombe juste', () => {
  assert.deepEqual([[1, 2], [3, 4], [5, 4]].map(([n]) => cleanSettings('ardoise', { limit: n }).limit), [2, 4, 4]); assert.equal(cleanSettings('ardoise', { enhc: true }).min, 1);
  const { r, ps } = table(3, { surr: true, limit: 4 }), [a, b, c] = ps; for (const n of [1, 3, 6]) assert.throws(() => r.handle(a, { t: 'bet', amount: n }), /deux par deux/);
  hand(r, ps, [2, 4, 4], [V(10), V(10), V(11), V(10), V(6), V(6), V(10), V(9)], { Joueur0: ['R'], Joueur1: ['R'] }); assert.deepEqual([a.slate, b.slate, a.clean, c.gift], [1, 2, true, 2]);
  r.handle(c, { t: 'pay', to: a.id }); assert.equal(r.view(c).table.gift, 1); r.handle(c, { t: 'pay', to: b.id }); assert.deepEqual([a.slate, b.slate, c.sent, r.pending], [2, 3, 2, false]);
  next(r, ps); r.admin(a, { do: 'settings', settings: { surr: false } }); r.handle(a, { t: 'bet', amount: 3 }); r.handle(b, { t: 'bet', amount: 2 });
  r.admin(a, { do: 'settings', settings: { surr: true } }); assert.deepEqual([a.bet, b.bet, r.phase], [0, 2, 'bet']); // la mise impaire est à refaire
});
test('ardoise : l’addition tombe, plafonnée, et attend chacun', () => {
  const { r, ps } = table(2, { every: 4, cap: 3 }), [a, b] = ps, lose = [V(10), V(10), V(10), V(8), V(8), V(10)];
  for (let i = 0; i < 4; i++) { assert.equal(r.view(a).table.in, 4 - i); if (i === 3) { a.credit = 1; b.guard = true; } hand(r, ps, [3, 1], lose); next(r, ps); }
  assert.equal(r.phase, 'bill'); const c = r.view(a).table.check; assert.deepEqual(c.map(x => [x.n, x.owed, !!x.later]), [[0, 12, true], [3, 4, false]]); assert.deepEqual([a.slate, b.slate, b.paid, b.guard], [12, 0, 3, false]);
  assert.equal(b.w.last('report').r.paid, 3); r.handle(a, { t: 'ready' }); assert.equal(r.phase, 'bill'); r.handle(b, { t: 'ready' }); assert.equal(r.phase, 'bet');
  r.bill(); assert.deepEqual([r.check[0].n, a.slate, a.credit], [4, 0, 0]); // crédit : une gorgée de plus la fois suivante
});
test('ardoise : une carte du bar récompense une main bien jouée, pas la chance', () => {
  const { r, ps } = table(2, { bar: true }), [a, b] = ps;
  hand(r, ps, [1, 1], [V(10), V(10), V(6), V(3), V(3), V(10), V(4), V(10)], { Joueur1: ['H'] }); // 13 contre 6 : rester est juste, tirer est faux
  assert.ok(a.wins.length && b.wins.length); assert.equal(r.view(a).table.bar, null); r.handle(a, { t: 'pay', to: b.id }); r.handle(b, { t: 'pay', to: 'me' });
  assert.ok(Object.hasOwn(BAR, a.card)); assert.equal(b.card, null); assert.equal(r.view(b).table.bar, null); r.handle(a, { t: 'bar', drop: true }); assert.equal(a.card, null);
});
test('ardoise : effet de chaque carte du bar', () => {
  const { r, ps } = table(3), [a, b, c] = ps; hand(r, ps, [1, 1, 1], [V(10), V(10), V(10), V(10), V(9), V(9), V(9), V(9)]);
  const play = (k, to, x = 6, y = 1) => { Object.assign(a, { slate: x, card: k }); b.slate = y; c.slate = 0; r.handle(a, { t: 'bar', to }); return [a.slate, b.slate, c.slate]; };
  assert.deepEqual(play('tournee'), [7, 2, 1]); assert.deepEqual(play('partage', b.id, 7), [4, 4, 0]); assert.deepEqual(play('pourboire', b.id), [4, 3, 0]); assert.deepEqual(play('eau', null, 1), [0, 1, 0]);
  play('videur'); assert.ok(a.guard); play('credit'); assert.equal(a.credit, 1); play('quitte'); assert.ok(a.quitte); r.since = 3; play('surprise'); assert.ok(r.due);
  b.guard = true; a.card = 'pourboire'; a.slate = 4; assert.throws(() => r.handle(a, { t: 'bar', to: b.id }), /videur/i); assert.equal(a.card, 'pourboire'); r.handle(a, { t: 'bar', to: c.id }); assert.equal(c.slate, 2);
  next(r, ps); assert.equal(r.phase, 'bill'); r.bill(); ps.forEach(p => r.handle(p, { t: 'ready' }));
  a.quitte = true; a.slate = 5; hand(r, ps, [2, 1, 1], [V(10), V(10), V(10), V(10), V(7), V(9), V(9), V(9)]); assert.deepEqual([a.slate, a.quitte], [12, false]); // doublée, plus la mise perdue
});
test('ardoise : suspendue pendant un choix, le compte à rebours s’arrête ; un départ ne bloque pas l’addition', () => {
  const { r, ps } = table(3), [a, b, c] = ps; hand(r, ps, [1, 1, 1], [V(10), V(10), V(10), V(10), V(10), V(7), V(7), V(8)]);
  r.admin(a, { do: 'pause', on: true }); assert.throws(() => r.handle(a, { t: 'pay', to: b.id }), /suspendue/); r.admin(a, { do: 'pause', on: false }); assert.ok(r.view(a).left > 20e3); r.handle(a, { t: 'pay', to: b.id }); assert.equal(r.view(a).left, 0);
  r.due = true; next(r, ps); assert.equal(r.phase, 'bill'); r.handle(a, { t: 'ready' }); r.handle(b, { t: 'ready' }); r.leave(c); assert.equal(r.phase, 'bet');
});
test('ardoise : parties entières de bots, ardoises entières et jamais négatives', () => {
  for (let k = 0; k < 6; k++) {
    const r = makeRoom('BBBBB', 'ardoise', { enhc: k % 2 === 1, surr: true, limit: 1 + k % 5 }); opened.push(r); r.addBots(2 + k % 5, 1 + k % 3); let go = null, n = 0, bills = 0;
    r.arm = (ms, f) => { go = f; }; r.disarm = () => { go = null; }; r.think = () => {}; r.start();
    while (n < 150) {
      if (r.phase === 'bet') { r.here.forEach(p => { p.bet = r.s.surr ? 2 + 2 * (n % (r.s.limit / 2)) : 1 + n % r.s.limit; }); r.deal(); n++; } else { const f = go; go = null; f(); }
      if (r.phase === 'bill') { bills++; assert.ok(r.check.every(c => c.n <= r.s.cap + 1)); } for (const p of r.here) assert.ok(Number.isInteger(p.slate) && p.slate >= 0, `ardoise ${p.slate}`);
    }
    assert.ok(bills > 20);
  }
});
