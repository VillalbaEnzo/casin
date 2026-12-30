import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { setTimeout as wait } from 'node:timers/promises';
import WebSocket from 'ws';
import { Hand, best, deck } from '../server/game/holdem.js';
import { BjTable } from '../server/game/blackjack.js';
import { makeQuestion, pickItems, cleanAnswer } from '../server/game/quiz.js';
import { attach, rooms } from '../server/game/hub.js';
import { DEFAULTS, TOPICS, cleanSettings, cleanName } from '../public/js/engine/tables.js';

const C = s => s.split(' ').map(x => ({ r: '23456789TJQKA'.indexOf(x[0]), s: 'shdc'.indexOf(x[1]) }));
const seeded = n => () => ((n = Math.imul(n ^ n >>> 15, n | 1) + 0x6d2b79f5 | 0) >>> 0) / 2 ** 32;

test('hold’em : classement des mains', () => {
  const order = ['2s 3d 5h 7c 9s Jd Kh', '2s 2d 5h 7c 9s Jd Kh', '2s 2d 5h 5c 9s Jd Kh', '2s 2d 2h 7c 9s Jd Kh', 'As 2d 3h 4c 5s Jd Kh', '2s 3d 4h 5c 6s Jd Kh', '2s 5s 7s 9s Js Kd Kh', '2s 2d 2h 7c 7s Jd Kh', '2s 2d 2h 2c 7s Jd Kh', 'As 2s 3s 4s 5s Jd Kh', 'Ts Js Qs Ks As 2d 2h'];
  const sc = order.map(h => best(C(h)).score); for (let i = 1; i < sc.length; i++) assert.ok(sc[i] > sc[i - 1], order[i]);
  assert.equal(best(C(order.at(-1))).name, 'Quinte flush royale');
  assert.equal(best(C('As Ad Kh Kc 9s 9d 2h')).score, best(C('Ac Ah Ks Kd 9h 9c 3h')).score);
});
test('hold’em : tapis inégaux, pots annexes et mise en trop rendue', () => {
  // Paquet pris par la fin : distribution b, c, a (deux tours), puis le tableau.
  const fixed = C('7d 2c 9h 8c 4s Kd Qc Ah Ks Qd As');
  const h = new Hand({ players: [{ id: 'a', stack: 300 }, { id: 'b', stack: 50 }, { id: 'c', stack: 100 }], sb: 5, bb: 10, button: 0, cards: fixed });
  assert.deepEqual(h.seats.map(s => s.hole.map(c => c.r)), [[11, 11], [12, 12], [10, 10]]);
  assert.equal(h.seat.id, 'a'); assert.ok(h.act('raise', 300)); assert.ok(h.act('call')); assert.ok(h.act('call'));
  assert.ok(h.runout); while (h.phase === 'play') h.step();
  assert.deepEqual(h.seats.map(s => s.stack), [300, 150, 0]); // b : 3×50 ; a : 2×50 + 200 rendus
});
test('hold’em : un tapis trop court ne rouvre pas les enchères', () => {
  const h = new Hand({ players: [{ id: 'a', stack: 500 }, { id: 'b', stack: 500 }, { id: 'c', stack: 130 }], sb: 5, bb: 10, button: 0, cards: deck(seeded(3)) });
  h.act('raise', 100); h.act('call'); assert.equal(h.seat.id, 'c'); assert.equal(h.options().min, 130); assert.ok(h.act('raise', 130));
  assert.equal(h.seat.id, 'a'); assert.deepEqual([h.options().call, h.options().raise], [30, false]); assert.equal(h.act('raise', 500), false);
});
test('hold’em : en tête-à-tête le bouton paie la petite blinde et parle en premier', () => {
  const h = new Hand({ players: [{ id: 'a', stack: 100 }, { id: 'b', stack: 100 }], sb: 5, bb: 10, button: 1, cards: deck(seeded(4)) });
  assert.equal(h.seat.id, 'b'); assert.equal(h.seats[1].bet, 5); h.act('call'); assert.equal(h.seat.id, 'a'); h.act('call'); assert.equal(h.street, 1); assert.equal(h.seat.id, 'a');
});
test('hold’em : 4 000 mains au hasard, aucun jeton créé ni perdu', () => {
  const rng = seeded(7);
  for (let k = 0; k < 4000; k++) {
    const n = 2 + Math.floor(rng() * 6), players = Array.from({ length: n }, (_, i) => ({ id: 'p' + i, stack: 1 + Math.floor(rng() * 400) })), sum = players.reduce((a, p) => a + p.stack, 0);
    const h = new Hand({ players, sb: 5, bb: 10, button: Math.floor(rng() * n), cards: deck(rng) }); let turns = 0;
    while (h.phase === 'play') {
      assert.ok(++turns < 400, 'boucle'); if (h.runout) { h.step(); continue; }
      const o = h.options(), x = rng();
      if (x < 0.03) h.leave('p' + Math.floor(rng() * n));
      else if (o.raise && x < 0.35) assert.ok(h.act('raise', o.min + Math.floor(rng() * rng() * (o.max - o.min + 1)))); else h.act(x < 0.5 ? 'fold' : 'call');
    }
    assert.equal(h.seats.reduce((a, s) => a + s.stack, 0), sum); assert.ok(h.seats.every(s => s.stack >= 0 && Number.isInteger(s.stack)));
  }
});
test('blackjack à plusieurs : comptes justes sur 5 000 donnes', () => {
  const rng = seeded(11), t = new BjTable(rng);
  for (let k = 0; k < 5000; k++) {
    const rules = cleanSettings('bj', { decks: 1 + k % 8, enhc: k % 3 === 0, h17: k % 2 === 0, surr: true, pays: k % 5 ? 1.5 : 1.2 }), n = 1 + Math.floor(rng() * 7);
    t.deal(rules, Array.from({ length: n }, (_, i) => ({ id: i, bet: 10 + i, bank: 25 }))); let g = 0;
    while (t.phase === 'play') { assert.ok(++g < 400); const ok = Object.entries(t.can()).filter(([, v]) => v).map(([m]) => m); if (rng() < 0.02) t.leave(Math.floor(rng() * n)); else assert.ok(t.act(ok[Math.floor(rng() * ok.length)])); }
    for (const s of t.seats) { assert.ok(s.bank >= 0); assert.ok(Math.abs(s.bank + s.payout - (25 + 10 + s.id) - s.net) < 0.011, JSON.stringify(s)); }
  }
});
test('quiz : chaque question se prépare et se corrige côté serveur', () => {
  const rules = { h17: false, enhc: false, surr: true };
  for (const topic of Object.keys(TOPICS)) for (const item of pickItems(topic, 12)) {
    const c = makeQuestion(item, rules), a = c.q.kind === 'number' ? '3' : c.q.kind === 'hold' ? 5 : c.q.options.find(o => !o.disabled).id;
    assert.notEqual(cleanAnswer(c, a), undefined); assert.equal(cleanAnswer(c, '<x>'), undefined); assert.equal(typeof c.q.explain(null), 'string');
    assert.ok(!('right' in c.view)); JSON.stringify(c.view);
  }
  assert.equal(pickItems('mix', 7).length, 7);
});
test('réglages et pseudos bornés', () => {
  const s = cleanSettings('bj', { chips: -5, min: 100, limit: 3, max: 99, time: 'x', enhc: true, surr: true, piege: 1 });
  assert.deepEqual([s.chips, s.min, s.limit, s.max, s.time, s.surr, 'piege' in s], [1, 100, 100, 7, DEFAULTS.bj.time, false, false]);
  assert.equal(cleanName('  Zoé   B '), 'Zoé B'); assert.equal(cleanName('<b>'), null);
});

const srv = createServer(); attach(srv, { trustProxy: false }); await new Promise(r => srv.listen(0, '127.0.0.1', r)); // aucun compte : les invités jouent aussi
const open = []; test.after(() => { open.forEach(w => w.terminate()); rooms.forEach(r => r.close()); srv.close(); });
async function player() {
  const ws = new WebSocket(`ws://127.0.0.1:${srv.address().port}/ws`), waits = new Map(); let n = 0; open.push(ws); await new Promise(r => ws.once('open', r));
  const p = { ws, S: null, got: [], call: (t, d) => new Promise((ok, ko) => { waits.set(++n, [ok, ko]); ws.send(JSON.stringify({ ...d, t, re: n })); }),
    async until(f) { for (let i = 0; i < 1500; i++) { if (p.S && f(p.S)) return p.S; await wait(10); } throw new Error('État jamais atteint : ' + JSON.stringify(p.S)?.slice(0, 600)); }, me: () => p.S.players.find(x => x.id === p.S.you) };
  ws.on('message', d => { const m = JSON.parse(d); if (m.re) { const w = waits.get(m.re); m.error ? w[1](new Error(m.error)) : w[0](m.data); } else { p.got.push(m); if (m.t === 'state') p.S = m.room; } });
  return p;
}
test('table de blackjack : code, pseudo, droits de l’administrateur, jetons, reconnexion', async () => {
  const a = await player(), b = await player();
  const { code, token } = await a.call('create', { game: 'bj', name: 'Enzo', settings: { chips: 500, min: 10 } });
  assert.match(code, /^[A-Z2-9]{5}$/);
  await assert.rejects(b.call('peek', { code: 'ZZZZZZ' }), /Aucune table/);
  assert.equal((await b.call('peek', { code: code.toLowerCase() })).host, 'Enzo');
  await assert.rejects(b.call('join', { code, name: 'enzo' }), /déjà pris/);
  await b.call('join', { code, name: 'Léa' }); await a.until(s => s.players.length === 2);
  await assert.rejects(b.call('admin', { do: 'start' }), /administrateur/);
  await assert.rejects(b.call('admin', { do: 'chips', id: 'all', chips: 9 }), /administrateur/);
  const lea = a.S.players[1].id; await a.call('admin', { do: 'chips', id: lea, chips: 200 });
  await a.call('admin', { do: 'start' }); await b.until(s => s.phase === 'bet'); assert.equal(b.me().chips, 200);
  await assert.rejects(b.call('bet', { amount: 201 }), /assez/); await assert.rejects(b.call('bet', { amount: 5 }), /entre/);
  await a.call('bet', { amount: 50 }); await b.call('bet', { amount: 20 }); await b.until(s => s.phase !== 'bet');
  if (b.S.phase === 'play') {
    assert.equal(b.S.table.dealer[1], null); assert.ok(!JSON.stringify(b.S).includes('token'));
    await assert.rejects(b.S.table.seats[0].turn ? b.call('move', { move: 'S' }) : a.call('move', { move: 'S' }), /tour/);
    await a.call('admin', { do: 'chips', id: lea, chips: 777 }); await b.until(() => b.me().pending === 777);
    for (let i = 0; i < 6 && a.S.phase === 'play'; i++) { for (const p of [a, b]) await p.call('move', { move: 'S' }).catch(() => {}); await wait(20); }
    await b.until(s => s.phase === 'dealer' || s.phase === 'result'); if (b.S.phase === 'dealer') assert.ok(b.S.table.seats.every(x => x.hands.every(h => h.result === undefined)));
    await b.until(s => s.phase === 'result'); assert.equal(b.me().chips, 777);
  }
  a.ws.close(); await b.until(s => !s.players[0].online);
  const a2 = await player(); await assert.rejects(a2.call('resume', { code, token: 'faux' }), /place/); await a2.call('resume', { code, token }); await b.until(s => s.players[0].online);
  await a2.call('admin', { do: 'lock', on: true }); const c = await player(); await assert.rejects(c.call('join', { code, name: 'Tom' }), /fermé/);
  await a2.call('leave'); await b.until(s => s.host === s.you && s.players.length === 1);
});
test('table de hold’em : cartes adverses cachées, main jouée jusqu’au bout', async () => {
  const a = await player(), b = await player(), { code } = await a.call('create', { game: 'he', name: 'A1', settings: { chips: 100 } });
  await b.call('join', { code, name: 'B1' }); await a.call('admin', { do: 'start' }); await a.until(s => s.phase === 'play'); await b.until(s => s.phase === 'play');
  for (const p of [a, b]) for (const s of p.S.table.seats) assert.equal(s.hole[0] === null, s.id !== p.S.you);
  const [x, y] = a.S.table.opts ? [a, b] : [b, a];
  await x.call('act', { do: 'raise', to: 100 }); await y.until(s => s.table.opts); await y.call('act', { do: 'call' });
  rooms.get(code).speed = 0.01; const s = await a.until(z => ['result', 'wait', 'play'].includes(z.phase) && z.phase !== 'runout');
  assert.ok(s);
  await a.until(z => ['result', 'wait'].includes(z.phase)); assert.equal(a.S.players.reduce((n, p) => n + p.chips, 0), 200);
});
test('quiz : même question pour tous, réponse cachée jusqu’à la correction, classement', async () => {
  const a = await player(), b = await player(), { code } = await a.call('create', { game: 'quiz', name: 'Ana', settings: { topic: 'ed', n: 3 } });
  await b.call('join', { code, name: 'Bob' }); await a.call('admin', { do: 'start' });
  for (let no = 0; no < 3; no++) {
    for (const p of [a, b]) await p.until(s => s.phase === 'question' && s.table.no === no);
    assert.deepEqual(a.S.table.q, b.S.table.q); assert.ok(!('right' in a.S.table));
    await a.call('answer', { no, a: a.S.table.q.options[0].id }); assert.ok(!('right' in a.S.table)); await b.call('answer', { no, a: b.S.table.q.options[1].id });
    await a.until(s => s.phase === 'reveal'); assert.ok(a.S.table.right); await a.call('ready'); await b.call('ready');
  }
  await a.until(s => s.phase === 'final'); assert.equal(a.got.filter(m => m.t === 'attempt').length, 3);
  await a.call('admin', { do: 'start' }); await b.until(s => s.phase === 'question' && s.players.every(p => p.score === 0));
});

test('partie seul avec des bots : départ immédiat, main suivante, place cédée à un humain', async () => {
  const a = await player(), { code } = await a.call('create', { game: 'he', name: 'Solo', settings: { max: 4 }, bots: 9, level: 3, start: true });
  await a.until(s => s.phase === 'play'); assert.equal(a.S.players.length, 4); assert.equal(a.S.players.filter(p => p.bot === 3).length, 3);
  rooms.get(code).speed = 0.02;
  for (let i = 0, last = null; i < 5; i++) {
    while (a.S.phase !== 'result') { if (a.S.table?.opts) await a.call('act', { do: a.S.table.opts.call ? 'fold' : 'call' }).catch(() => {}); await wait(5); }
    for (const s of a.S.table.seats) if (!a.S.table.shown && s.id !== a.S.you) assert.equal(s.hole[0], null);
    last = a.S; await a.call('next'); await a.until(s => s !== last && s.phase !== 'result');
  }
  const b = await player(); await b.call('join', { code, name: 'Ami' }); await b.until(s => s.players.length === 4 && s.players.filter(p => p.bot).length === 2);
  await assert.rejects(b.call('admin', { do: 'bots', n: 1, level: 1 }), /administrateur/);
  await a.call('leave'); await b.until(s => s.host === s.you); await b.call('leave');
});
test('blackjack avec bots : ils misent, et attendent le joueur humain', async () => {
  const a = await player(), { code } = await a.call('create', { game: 'bj', name: 'Solo', bots: 3, level: 1, start: true }), r = rooms.get(code); r.speed = 0.02;
  await a.until(s => s.players.filter(p => p.bet).length >= 2); await wait(150); assert.equal(a.S.phase, 'bet');
  await a.call('bet', { amount: 10 }); await a.until(s => s.phase !== 'bet'); assert.equal(a.S.table.seats.length, 4);
  for (let i = 0; i < 300 && a.S.phase !== 'result'; i++) { if (a.S.table.can) await a.call('move', { move: 'S' }).catch(() => {}); await wait(5); }
  assert.equal(a.S.phase, 'result'); assert.ok(a.S.table.seats.every(s => s.hands.every(h => h.result)));
  await a.call('emote', { e: 0 }); for (let i = 0; i < 50 && !a.got.some(m => m.t === 'emote'); i++) await wait(5); assert.ok(a.got.some(m => m.t === 'emote')); await a.call('leave');
});
