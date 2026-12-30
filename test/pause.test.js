import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { makeRoom } from '../server/game/room.js';

const opened = []; test.after(() => opened.forEach(r => r.close()));
const seat = (game, n, settings = {}, bots = 0) => {
  const r = makeRoom('PPPPP', game, settings); opened.push(r); const ps = Array.from({ length: n }, (_, i) => { const p = r.add('Joueur' + i); r.connect(p, { seat: {}, push() {} }); return p; });
  r.addBots(bots, 2); return { r, ps, on: x => r.handle(ps[0], { t: 'admin', do: 'pause', on: x }) };
};
const eights = r => { r.t.rules = { decks: r.s.decks }; r.t.shoe = Array.from({ length: 300 }, () => ({ v: 8, r: 8, s: 0 })); };

test('pause : blackjack arrêté en pleine main, temps restant rendu, coups refusés', async () => {
  const { r, ps: [a, b], on } = seat('bj', 2, { time: 5 }); assert.throws(() => on(true), /Aucune partie/); r.handle(a, { t: 'admin', do: 'start' }); eights(r); r.speed = 0.04; // tour de 200 ms
  r.handle(a, { t: 'bet', amount: 10 }); r.handle(b, { t: 'bet', amount: 10 }); assert.equal(r.phase, 'play'); await wait(60);
  assert.throws(() => r.handle(b, { t: 'admin', do: 'pause', on: true }), /administrateur/); on(true); const left = r.view(a).left; assert.ok(left > 0 && left < r.total); assert.ok(r.view(b).paused);
  await wait(500); assert.deepEqual([r.phase, r.t.seat.id, r.view(a).left], ['play', a.id, left]); assert.throws(() => r.handle(a, { t: 'move', move: 'S' }), /suspendue/); on(true);
  on(false); assert.ok(Math.abs(r.until - Date.now() - left) < 30); r.handle(a, { t: 'move', move: 'S' }); assert.equal(r.t.seat.id, b.id);
  r.handle(b, { t: 'move', move: 'S' }); assert.equal(r.phase, 'dealer'); on(true); const shown = r.shown; await wait(200); assert.deepEqual([r.phase, r.shown], ['dealer', shown]); on(false); // le croupier aussi s'arrête
  for (let i = 0; i < 100 && r.phase !== 'result'; i++) await wait(10); assert.equal(r.phase, 'result'); on(true); assert.throws(() => r.handle(a, { t: 'next' }), /suspendue/); await wait(400); assert.equal(r.phase, 'result');
  on(false); for (const p of [a, b]) r.handle(p, { t: 'next' }); assert.equal(r.phase, 'bet'); r.close();
});
test('pause : mises gardées, bots immobiles, départ possible sans relancer la table', async () => {
  const { r, ps: [a, b], on } = seat('bj', 2, {}, 2); r.speed = 0.01; r.handle(a, { t: 'admin', do: 'start' }); r.handle(a, { t: 'bet', amount: 30 }); on(true); await wait(80);
  assert.deepEqual([r.phase, a.bet], ['bet', 30]); assert.ok(r.here.filter(p => p.bot).every(p => !p.bet)); r.handle(b, { t: 'leave' }); await wait(30); assert.equal(r.phase, 'bet');
  on(false); for (let i = 0; i < 100 && r.phase === 'bet'; i++) await wait(5); assert.notEqual(r.phase, 'bet'); r.close();
  const c = seat('bj', 2); c.r.handle(c.ps[0], { t: 'admin', do: 'start' }); eights(c.r); c.ps.forEach(p => c.r.handle(p, { t: 'bet', amount: 10 })); c.r.speed = 0.001; c.on(true); c.r.handle(c.ps[0], { t: 'leave' });
  await wait(80); assert.deepEqual([c.r.phase, c.r.t.seat.id, c.r.host.id], ['play', c.ps[1].id, c.ps[1].id]); c.r.handle(c.ps[1], { t: 'admin', do: 'pause', on: false }); await wait(60); assert.notEqual(c.r.phase, 'play'); c.r.close(); // l'hôte part : le suivant peut relancer
});
test('pause : hold’em, quiz et Tricheur s’arrêtent aussi', async () => {
  const h = seat('he', 2); h.r.handle(h.ps[0], { t: 'admin', do: 'start' }); h.r.speed = 0.002; h.on(true); const turn = h.r.h.seat.id; await wait(120); assert.equal(h.r.h.seat.id, turn); assert.throws(() => h.r.handle(h.ps.find(p => p.id === turn), { t: 'act', do: 'call' }), /suspendue/);
  h.on(false); h.r.handle(h.ps.find(p => p.id === turn), { t: 'act', do: 'call' }); assert.notEqual(h.r.h.seat?.id, turn); h.r.close();
  const q = seat('quiz', 2, { time: 5 }); q.r.speed = 0.02; q.r.handle(q.ps[0], { t: 'admin', do: 'start' }); q.on(true); await wait(250); assert.equal(q.r.phase, 'question'); assert.throws(() => q.r.handle(q.ps[0], { t: 'answer', no: 0, a: 1 }), /suspendue/); q.on(false); for (let i = 0; i < 100 && q.r.phase === 'question'; i++) await wait(10); assert.equal(q.r.phase, 'reveal'); q.r.close();
  const t = seat('triche', 4); t.r.speed = 0.005; t.r.handle(t.ps[0], { t: 'admin', do: 'start' }); assert.equal(t.r.phase, 'role'); t.r.disarm(); t.r.open(); t.ps.forEach(p => t.r.handle(p, { t: 'bet', amount: 10 })); assert.equal(t.r.phase, 'deal'); t.on(true); await wait(120); assert.equal(t.r.phase, 'deal');
  t.r.startVote(false); await wait(300); assert.equal(t.r.phase, 'vote'); assert.throws(() => t.r.handle(t.ps[1], { t: 'ballot', id: 'none' }), /suspendue/); t.on(false); t.ps.forEach(p => t.r.handle(p, { t: 'ballot', id: 'none' })); assert.equal(t.r.phase, 'verdict'); t.r.close();
});
