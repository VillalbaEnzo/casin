import test from 'node:test';
import assert from 'node:assert/strict';
import * as bj from '../public/js/engine/blackjack.js';

for (const [name, { rules }] of Object.entries(bj.PRESETS)) {
  test(`table ${name} : conforme au calcul d'espérance`, () => {
    const gaps = [];
    for (const id of bj.allCells()) {
      const { k, v, up } = bj.parseCell(id), cards = bj.cardsFor(k, v, () => 0);
      const mv = bj.advise(cards, up, rules), ev = bj.evs(cards, up, rules), best = Math.max(...Object.values(ev));
      assert.ok(mv in ev, id);
      assert.ok(bj.explain(cards, up, rules).length > 20 && bj.memo1(cards, up, rules));
      if (best - ev[mv] > 1e-9) gaps.push([id, mv, Object.keys(ev).find(m => ev[m] === best), +(best - ev[mv]).toFixed(4)]);
    }
    if (gaps.length) console.log(name, JSON.stringify(gaps));
    // Sabot infini contre 4-8 jeux : seuls des coups quasi équivalents peuvent différer.
    for (const g of gaps) assert.ok(g[3] < 0.01, g.join(' '));
  });
}
test('mains de plus de deux cartes', () => {
  const r = bj.PRESETS.classic.rules;
  assert.equal(bj.advise([11, 3, 4], 5, r), 'S');
  assert.equal(bj.advise([11, 2, 4], 5, r), 'H');
  assert.equal(bj.advise([5, 4, 7], 10, r), 'H');
  assert.equal(bj.advise([11, 11], 6, r, { P: false }), 'H');
});
