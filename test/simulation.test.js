import assert from 'node:assert/strict';
import test from 'node:test';
import * as bj from '../public/js/engine/blackjack.js';
import { Table } from '../public/js/engine/bjtable.js';

test('table réelle : la stratégie de base perd environ 0,5 % par main', () => {
  let seed = 42; const rng = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (const [name, { rules }] of Object.entries(bj.PRESETS)) {
    const t = new Table(rules, rng); let net = 0; const N = 1000000;
    for (let i = 0; i < N; i++) {
      t.deal(1, 100);
      while (t.phase === 'play') t.act(bj.advise(t.vals(t.hand.cards), t.up, rules, t.can()));
      net += t.net;
    }
    console.log(name, (100 * net / N).toFixed(2) + ' %');
    assert.ok(net / N < 0.001 && net / N > -0.011, name + ' ' + net / N);
  }
});
