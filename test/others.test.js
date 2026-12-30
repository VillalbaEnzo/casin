import test from 'node:test';
import assert from 'node:assert/strict';
import * as vp from '../public/js/engine/videopoker.js';
import * as he from '../public/js/engine/holdem.js';
import { BETS, martingale } from '../public/js/engine/edge.js';
import { trueSpot, drawCards, countOf } from '../public/js/engine/count.js';

test('vidéo poker : fréquences des 2 598 960 mains', () => {
  const n = Array(10).fill(0);
  for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) for (let d = c + 1; d < 52; d++) for (let e = d + 1; e < 52; e++) n[vp.rank5(a, b, c, d, e)]++;
  assert.deepEqual(n.slice(2), [123552, 54912, 10200, 5108, 3744, 624, 36, 4]);
  assert.equal(n[1], 337920);
});
test('vidéo poker : la règle simple est quasi optimale', () => {
  let loss = 0, same = 0; const N = 150, t0 = Date.now();
  for (let i = 0; i < N; i++) { const h = vp.dealHand(), ev = vp.solve(h), gap = Math.max(...ev) - ev[vp.classify(h).mask]; loss += gap; if (gap < 1e-9) same++; }
  console.log(`accord ${same}/${N}, perte ${(loss / N).toFixed(4)}, ${((Date.now() - t0) / N).toFixed(0)} ms/main`);
  assert.ok(same / N > 0.85 && loss / N < 0.01);
});
test('vidéo poker : une main existe pour chaque catégorie', () => { for (const [c] of vp.CATS) { const t = Date.now(); const q = vp.handFor(c); assert.equal(vp.classify(q.hand).cat, c); if (Date.now() - t > 1500) console.log('lent', c, Date.now() - t); } });
test('hold’em : outs, cotes et ranges', () => {
  const want = { flush: 9, oesd: 8, gut: 4, combo: 15, gutfl: 12, over: 6, set: 10, twop: 4 };
  for (const [k, n] of Object.entries(want)) for (let i = 0; i < 40; i++) assert.equal(he.drawSpot(k).outs.length, n, k);
  for (const k in want) { const seen = new Set(); for (let i = 0; i < 60; i++) { const s = he.oddsSpot(k); assert.equal(s.ev > 0, s.call); seen.add(s.call); } assert.equal(seen.size, 2, k); }
  const p = Object.keys(he.RFI).map(he.rangePct); console.log(Object.keys(he.RFI).map((k, i) => k + ' ' + (p[i] * 100).toFixed(1)).join(', '));
  assert.ok(p[0] < p[1] && p[1] < p[2] && p[2] < p[3]);
  assert.equal(he.ALL_HANDS.length, 169); assert.equal(new Set(he.ALL_HANDS).size, 169);
  for (const R of Object.values(he.RANGES)) for (const h of R) assert.ok(he.ALL_HANDS.includes(h), h);
});
test('divers', () => {
  assert.ok(Math.abs(BETS.zero.edge - 100 / 37) < 0.01); assert.ok(Math.abs(BETS.dzero.edge - 200 / 38) < 0.01);
  let s = 0; for (let i = 0; i < 20000; i++) s += martingale().end - 1000; console.log('martingale, moyenne', (s / 20000).toFixed(0));
  assert.ok(s < 0); assert.equal(countOf(drawCards(52)), 0);
  for (let i = 0; i < 200; i++) { const t = trueSpot(); assert.equal(t.rc / t.decks, t.tc); }
});
