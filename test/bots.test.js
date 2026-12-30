import test from 'node:test';
import assert from 'node:assert/strict';
import { Hand, best, deck } from '../server/game/holdem.js';
import { BjTable } from '../server/game/blackjack.js';
import { bjMove, equity, heAct, rank7 } from '../server/game/bots.js';
import { cleanSettings } from '../public/js/engine/tables.js';
import { cleanRules, evs } from '../public/js/engine/blackjack.js';

const C = s => s.split(' ').map(x => ({ r: '23456789TJQKA'.indexOf(x[0]), s: 'shdc'.indexOf(x[1]) }));
const seeded = n => () => ((n = Math.imul(n ^ n >>> 15, n | 1) + 0x6d2b79f5 | 0) >>> 0) / 2 ** 32;

test('bots : l’évaluation rapide classe comme la référence', () => {
  const rng = seeded(21);
  for (let k = 0; k < 6000; k++) { const d = deck(rng), a = d.slice(0, 7), b = d.slice(7, 14); assert.equal(Math.sign(rank7(a) - rank7(b)), Math.sign(best(a).score - best(b).score), JSON.stringify([a, b])); }
  assert.ok(Math.abs(equity(C('As Ah'), [], 1, 8000) - 0.852) < 0.03); assert.ok(Math.abs(equity(C('7s 2h'), [], 1, 8000) - 0.346) < 0.03);
});
test('bots de hold’em : coups légaux, et les plus forts gagnent', () => {
  const net = { 1: 0, 2: 0, 3: 0 }, hands = 2500, rng = seeded(5);
  for (let k = 0; k < hands; k++) {
    const levels = [1, 2, 3, 1, 2, 3], h = new Hand({ players: levels.map((l, i) => ({ id: i, stack: 1000 })), sb: 5, bb: 10, button: k % 6, cards: deck(rng) }); let g = 0;
    while (h.phase === 'play') {
      assert.ok(++g < 300); if (h.runout) { h.step(); continue; }
      const s = h.seat, a = heAct(levels[s.id], { hole: s.hole, board: h.board, pot: h.pot, bet: s.bet, stack: s.stack, foes: h.live.length - 1, bb: 10, o: h.options() });
      assert.ok(h.act(a.do, a.to), JSON.stringify([a, h.options()]));
    }
    h.seats.forEach(s => (net[levels[s.id]] += s.net));
  }
  console.log('grosses blindes gagnées pour 100 mains', Object.fromEntries(Object.entries(net).map(([l, n]) => [l, +(n / 10 / (hands * 2) * 100).toFixed(1)])));
  assert.ok(net[3] > net[2] && net[2] > net[1], JSON.stringify(net));
});
test('bots de blackjack : coups permis, et des erreurs de moins en moins chères', () => {
  // Coût exact de chaque décision plutôt que gains observés : la chance n'y joue aucun rôle.
  const rules = cleanSettings('bj', {}), r = cleanRules(rules), cost = {};
  for (const l of [1, 2, 3]) {
    const t = new BjTable(seeded(40)); let sum = 0, hands = 4000;
    for (let k = 0; k < hands; k++) { t.deal(rules, [{ id: 0, bet: 10, bank: 1000 }]); while (t.phase === 'play') { const can = t.can(), v = t.cur.cards.map(c => c.v), mv = bjMove(l, v, t.up, rules, can), ev = evs(v, t.up, r, can); sum += Math.max(...Object.values(ev)) - ev[mv]; assert.ok(t.act(mv), mv); } }
    cost[l] = +(sum / hands * 100).toFixed(2);
  }
  console.log('erreurs, en % de la mise', cost); assert.ok(cost[1] > 2 * cost[2] && cost[2] > 2 * cost[3] && cost[3] < 0.1, JSON.stringify(cost));
});
