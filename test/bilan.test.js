import test from 'node:test';
import assert from 'node:assert/strict';
import { Hand, deck } from '../server/game/holdem.js';
import { drawOf, judgeHe } from '../server/game/judge.js';
import { makeRoom } from '../server/game/room.js';
import { Journal, judgeBj } from '../public/js/journal.js';

const C = s => s.split(' ').map(x => ({ r: '23456789TJQKA'.indexOf(x[0]), s: 'shdc'.indexOf(x[1]) }));
const rules = { h17: false, enhc: false, surr: false }, can = { H: true, S: true, D: true, P: false, R: false };
const fake = () => { const got = []; return { got, seat: {}, push: m => got.push(m), last: t => got.filter(m => m.t === t).at(-1) }; };

test('blackjack : décision comparée au tableau, coût en jetons, case à retravailler', () => {
  const bad = judgeBj([10, 6], 10, rules, can, 'S', 100); assert.deepEqual([bad.ok, bad.best, bad.item], [false, 'Tirer', 'bj:h:16:10']); assert.ok(bad.cost > 0 && bad.cost < 5);
  assert.equal(judgeBj([10, 6], 6, rules, can, 'S', 100).ok, true);
  assert.equal(judgeBj([5, 4, 7], 10, rules, { H: true, S: true }, 'S', 10).item, 'bj:h:16:10'); // trois cartes, même réponse
  assert.equal(judgeBj([5, 4, 2], 6, rules, { H: true, S: true }, 'S', 10).item, null); // la case dirait « doubler », impossible ici
  const j = new Journal('bj'); j.note(bad); j.note(bad); j.note(judgeBj([10, 9], 5, rules, can, 'S', 10)); j.hand(-100); j.hand(150);
  const r = j.report({}); assert.deepEqual([r.dec, r.good, r.errors.length, r.errors[0].n, r.hands, r.won, r.net, r.top], [3, 1, 1, 2, 2, 1, 50, 150]); assert.deepEqual(r.cells['bj:h:16:10'], [2, 0]); JSON.stringify(r);
});
test('hold’em : ouvertures jugées selon la place, silence quand un autre est entré', () => {
  const mk = (n, stack = 1000) => new Hand({ players: Array.from({ length: n }, (_, i) => ({ id: 'p' + i, stack })), sb: 5, bb: 10, button: 0, cards: deck(Math.random) });
  const h = mk(6); h.seat.hole = C('7h 2c'); let d = judgeHe(h, 'raise'); assert.deepEqual([d.ok, d.best, d.item], [false, 'Passer', 'he:pf:HJ:mido'.replace('HJ', 'UTG')]);
  h.act('fold'); h.act('fold'); h.act('fold'); h.seat.hole = C('Kh 2h'); d = judgeHe(h, 'raise'); assert.deepEqual([d.ok, d.item.split(':')[2]], [true, 'BTN']); assert.equal(judgeHe(h, 'call').ok, false);
  h.act('raise', 30); h.seat.hole = C('Ah Ac'); assert.equal(judgeHe(h, 'fold'), null);
  const l = mk(6); l.act('call'); assert.equal(judgeHe(l, 'raise'), null); assert.equal(judgeHe(mk(6, 100), 'fold'), null); // suivi avant toi ; tapis trop court
});
test('hold’em : tirages reconnus, et payés au bon prix', () => {
  assert.deepEqual(drawOf(...['Ah 7h', 'Kh 4h 9c'].map(C)), { key: 'flush', outs: 9 }); assert.deepEqual(drawOf(...['9s 8d', '7h 6c Kd 2s'].map(C)), { key: 'oesd', outs: 8 }); assert.deepEqual(drawOf(...['9s 8d', '6h 5c Kd'].map(C)), { key: 'gut', outs: 4 });
  assert.equal(drawOf(...['Ah Kd', '9h 6c 2d'].map(C)), null); assert.equal(drawOf(...['9s 9d', '7h 6c 8d'].map(C)), null); assert.equal(drawOf(...['Ah 2c', 'Kh 4h 9h'].map(C)), null);
  const spot = bet => { const h = new Hand({ players: [{ id: 'a', stack: 1000 }, { id: 'b', stack: 1000 }], sb: 50, bb: 100, button: 0, cards: deck(Math.random) }); h.act('call'); h.act('call'); h.act('raise', bet); h.seat.hole = C('9s 8d'); h.board = C('6h 5c Kd'); return h; };
  assert.deepEqual([judgeHe(spot(200), 'call').ok, judgeHe(spot(200), 'fold').ok], [false, true]); assert.ok(judgeHe(spot(200), 'call').cost > 0);
  const free = spot(200); free.act('call'); assert.equal(judgeHe(free, 'fold').ok, false); assert.equal(judgeHe(free, 'call'), null);
});
test('se lever : bilan à la fin de la main, en pleine main, ou en étant retiré', () => {
  const r = makeRoom('AAAAA', 'bj', { chips: 500, min: 10 }), a = r.add('Ana'), b = r.add('Bob'), wa = fake(), wb = fake(); r.connect(a, wa); r.connect(b, wb); r.admin(a, { do: 'start' });
  const C2 = v => ({ v, r: v === 11 ? 1 : v, s: 0 }); r.t.rules = { decks: r.s.decks }; r.t.shoe = Array.from({ length: 300 }, () => C2(8)); // 8-8 partout : personne n'a blackjack
  r.handle(a, { t: 'bet', amount: 50 }); r.handle(b, { t: 'bet', amount: 20 }); assert.equal(r.phase, 'play'); assert.equal(r.view(a).staked, 50); assert.ok(!JSON.stringify(r.view(b)).includes('kinds'));
  r.handle(a, { t: 'stand', on: true }); assert.ok(!a.left); assert.equal(r.view(a).stand, true); assert.equal(r.view(b).stand, false);
  r.handle(a, { t: 'move', move: 'S' });
  const cut = r.handle(b, { t: 'leave' }).report; assert.deepEqual([cut.cut, cut.net, cut.hands], [20, -20, 1]); // parti en pleine main
  for (let i = 0; i < 20 && r.phase === 'dealer'; i++) r.reveal(); assert.equal(r.phase, 'result'); const seen = wa.last('report').r; assert.deepEqual([seen.hands, seen.dec, seen.good], [1, 1, 0]); assert.equal(seen.errors[0].best, 'Séparer');
  r.handle(a, { t: 'next' }); assert.ok(a.left); assert.equal(wa.last('left').r.net, seen.net); r.close();
  const k = makeRoom('BBBBB', 'he', {}), h = k.add('Hote'), v = k.add('Vic'), wv = fake(); k.connect(h, fake()); k.connect(v, wv); k.admin(h, { do: 'kick', id: v.id }); assert.equal(wv.last('kicked').r.hands, 0); assert.ok(k.handle(h, { t: 'stand', on: true }).report); k.close();
});
