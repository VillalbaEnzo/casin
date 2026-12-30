import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { makeRoom } from '../server/game/room.js';
import { accepts } from '../public/js/engine/onedeck.js';
import { CHEATS, HANDS, QUOTA } from '../public/js/engine/tricheur.js';
import { cleanSettings } from '../public/js/engine/tables.js';

const fake = () => { const got = []; return { got, seat: {}, push: m => got.push(m), last: t => got.filter(m => m.t === t).at(-1) }; };
const id = c => c.r * 4 + c.s, V = (v, s = 0) => ({ v, r: v === 11 ? 1 : v, s });
const opened = []; test.after(() => opened.forEach(r => r.close())); // un test raté ne laisse pas de minuterie derrière lui
function table(n = 4, bots = 0, settings = {}) {
  const r = makeRoom('TTTTT', 'triche', settings); opened.push(r); const ps = Array.from({ length: n }, (_, i) => { const p = r.add('Joueur' + i); p.w = fake(); r.connect(p, p.w); return p; });
  r.addBots(bots, 3); return { r, ps, go() { r.admin(ps[0], { do: 'start' }); assert.equal(r.phase, 'role'); r.disarm(); r.open(); return { cheat: ps.find(p => p.id === r.cheatId), honest: ps.filter(p => p.id !== r.cheatId) }; } };
}
/** Sabot truqué : `cards` sortent dans cet ordre. */
const stack = (r, cards) => { const deal = r.t.deal.bind(r.t); r.t.deal = (s, b, o) => { r.t.rules = { ...s }; r.t.shoe = [...Array.from({ length: 40 }, (_, i) => V(2 + i % 5, i % 4)), ...[...cards].reverse()]; return deal(s, b, { ...o, fresh: false }); }; };
const bets = (r, ps, n = 10) => { ps.forEach(p => r.handle(p, { t: 'bet', amount: n })); r.trick.offer = Object.keys(CHEATS); };
const result = r => { for (let i = 0; i < 30 && r.phase === 'dealer'; i++) r.reveal(); assert.equal(r.phase, 'result'); };

test('tricheur : réglages, démarrage et réglages figés en cours de partie', () => {
  const s = cleanSettings('triche', { decks: 6, enhc: true, limit: 9999, min: 10, max: 9, seuil: 99 }); assert.deepEqual([s.decks, s.enhc, s.surr, s.limit, s.max, s.seuil], [1, false, true, 100, 6, 12]);
  const a = table(2, 3); assert.throws(() => a.go(), /3 humains/); a.r.close(); const b = table(3); assert.throws(() => b.go(), /4 joueurs/); b.r.close();
  const c = table(3, 1), { cheat } = c.go(); assert.ok(cheat && !cheat.bot); assert.equal(c.r.goal, 200);
  assert.throws(() => c.r.add('Retard'), /en cours/); for (const x of ['settings', 'chips', 'bots']) assert.throws(() => c.r.admin(c.ps[0], { do: x, id: 'all', chips: 5 }), /Pas pendant/); c.r.close();
});
test('tricheur : échange caché, payé, et jamais montré aux autres', () => {
  const { r, ps, go } = table(4), { cheat, honest } = go();
  // Cartes cachées 5, 6, 7, 8 ; croupier 10 ; cartes visibles 9 ; carte du croupier 7.
  stack(r, [V(5), V(6), V(7), V(8), V(10), V(9), V(9, 1), V(9, 2), V(9, 3), V(7, 1)]); bets(r, ps); assert.equal(r.phase, 'deal');
  for (const p of ps) for (const s of r.view(p).table.seats) assert.equal(s.hands[0].cards[0], null);
  for (const p of honest) { assert.equal(r.view(p).table.cheat, undefined); assert.equal(r.view(p).table.role, 'honnete'); assert.throws(() => r.handle(p, { t: 'cheat', do: 'echange', id: cheat.id }), /inconnue/); }
  const foe = honest[0], card = p => r.t.seats.find(s => s.id === p.id).hands[0].cards[0], [mine, his] = [card(cheat), card(foe)];
  assert.deepEqual(r.view(cheat).table.cheat.deal.foes.find(f => f.id === foe.id).card, his);
  r.handle(cheat, { t: 'cheat', do: 'echange', id: foe.id }); assert.deepEqual([card(cheat), card(foe), r.box, r.spent], [his, mine, 0, 2]);
  assert.throws(() => r.handle(cheat, { t: 'cheat', do: 'echange', id: foe.id }), /Déjà/); assert.throws(() => r.handle(cheat, { t: 'cheat', do: 'oeil' }), /maigre/); r.begin();
  const v = r.view(foe).table.seats; assert.deepEqual(v.find(s => s.id === foe.id).hands[0].cards[0], mine);
  for (const s of v) if (s.id !== foe.id) { assert.equal(s.hands[0].cards[0], null); assert.equal(s.hands[0].hid, true); assert.equal(s.hands[0].total, 9); }
  r.close();
});
test('tricheur : manche, coup d’œil, espion, défausse et piège', () => {
  const { r, ps, go } = table(4), { cheat, honest } = go(); stack(r, [V(5), V(5), V(5), V(5), V(10), V(9), V(9), V(9), V(9), V(7)]); r.box = 200; bets(r, ps);
  const seat = r.t.seats.find(s => s.id === cheat.id), see = () => r.view(cheat).table.cheat, count = r.t.shoe.length, buy = (d, m) => r.handle(cheat, { t: 'cheat', do: d, ...m });
  assert.equal(see().hole, null); buy('espion'); assert.equal(see().hole.v, 7); buy('croupier'); assert.equal(see().hole.v, 6); assert.equal(r.t.shoe.length, count); // 10 et 6 : il doit tirer
  const top = r.t.shoe.at(-1); buy('defausse'); assert.deepEqual(see().deal.own, top); assert.equal(r.t.shoe.length, count); seat.hands[0].cards[0] = V(5);
  buy('oeil'); assert.throws(() => buy('manche', { value: 1 }), /Choisis/); buy('manche', { value: 7 }); assert.equal(r.spent, 10); assert.equal(r.box, 100); assert.equal(see().next, null);
  for (const p of honest) { const t = r.view(p).table; assert.ok(!('cheat' in t)); assert.equal(t.dealer[1], null); }
  r.begin(); assert.throws(() => buy('echange', { id: honest[0].id }), /Trop tard/);
  while (r.t.seat.id !== cheat.id) { const p = ps.find(x => x.id === r.t.seat.id); assert.equal(p.j.dec, 0); r.handle(p, { t: 'move', move: 'S' }); assert.equal(p.j.dec, 1); }
  assert.equal(see().next.v, 7); r.handle(cheat, { t: 'move', move: 'H' }); assert.equal(seat.hands[0].cards.at(-1).v, 7); if (r.phase === 'play') assert.equal(r.t.shoe.length, count); assert.equal(cheat.j.dec, 0); // coup éclairé, non noté
  r.close();
});
test('tricheur : poisse, peau de banane et fausse preuve visent un joueur, bot compris', () => {
  const { r, ps, go } = table(4, 1), { cheat, honest: [a, b, c] } = go(), bot = r.here.find(p => p.bot); ps.forEach(p => (p.bet = 10)); bot.bet = 10;
  stack(r, [V(10), V(10), V(10), V(10), V(10), V(10, 1), V(9), V(9, 1), V(9, 2), V(9, 3), V(4), V(7)]); r.deal(); r.trick.offer = Object.keys(CHEATS); r.box = 200;
  const hand = p => r.t.seats.find(s => s.id === p.id).hands[0].cards, buy = (d, id) => r.handle(cheat, { t: 'cheat', do: d, id }), n = r.t.shoe.length;
  assert.throws(() => buy('poisse', cheat.id), /Choisis/); assert.throws(() => buy('preuve'), /Choisis/); assert.equal(r.spent, 0);
  buy('poisse', a.id); assert.equal(hand(a)[0].v + hand(a)[1].v, 15); assert.equal(r.t.shoe.length, n); // 9 et 6
  buy('preuve', b.id); const fake = hand(b)[0], shown = [r.t.dealer[0], hand(a)[1], hand(c)[1], hand(bot)[1]]; assert.ok(shown.some(x => id(x) === id(fake))); assert.notEqual(id(fake), id(hand(cheat)[1])); assert.equal(r.t.shoe.length, n + 1);
  hand(bot)[0] = V(8); r.t.shoe.splice(3, 0, V(10, 3)); buy('banane', bot.id); assert.equal(r.spent, 6);
  for (const p of [a, b, c]) assert.ok(!('cheat' in r.view(p).table) && r.view(p).table.seats.every(s => s.hands[0].cards[0] === null));
  r.begin(); while (r.t.seat?.id !== bot.id) r.handle(ps.find(p => p.id === r.t.seat.id), { t: 'move', move: 'S' });
  r.before(bot, 'S'); assert.ok(r.trick.trip); r.before(bot, 'H'); r.t.act('H'); assert.ok(hand(bot).reduce((x, y) => x + y.v, 0) > 21); assert.equal(r.log.at(-1).card.v, 10); r.close();
});
test('tricheur : trois triches au hasard par main, et la distribution finit quand tous sont prêts', () => {
  const { r, ps, go } = table(4), { cheat, honest } = go(), seen = new Set();
  for (let k = 0; k < 60; k++) { r.phase = 'bet'; r.due = null; r.open(); ps.forEach(p => r.handle(p, { t: 'bet', amount: 10 })); const o = r.trick.offer; assert.equal(new Set(o).size, 3); o.forEach(x => seen.add(x)); }
  assert.equal(seen.size, Object.keys(CHEATS).length); const no = Object.keys(CHEATS).find(k => !r.trick.offer.includes(k)); assert.throws(() => r.handle(cheat, { t: 'cheat', do: no }), /pas proposée/);
  for (const p of honest) r.handle(p, { t: 'ready' }); assert.equal(r.phase, 'deal'); assert.ok(!('ready' in r.view(honest[0]).players[0])); r.handle(cheat, { t: 'ready' }); assert.notEqual(r.phase, 'deal'); r.close();
});
test('tricheur : cagnotte plafonnée, et caisse noire égale aux gains', () => {
  const { r, ps, go } = table(4), { cheat } = go(); stack(r, [V(10), V(10), V(10), V(10), V(10), V(10), V(10), V(10), V(10), V(7)]); bets(r, ps, 50); r.begin();
  while (r.phase === 'play') r.handle(ps.find(p => p.id === r.t.seat.id), { t: 'move', move: 'S' }); result(r);
  assert.equal(r.pot, 80); assert.equal(r.box, 20 + 50); assert.equal(cheat.chips, 1050); for (const p of ps) assert.ok(!JSON.stringify(r.view(p).table.seats).includes('null')); r.close();
});
test('tricheur : votes, faux accusé innocenté, puis tricheur démasqué', () => {
  const { r, go } = table(5), { cheat, honest } = go(), [a, b, c, d] = honest; r.pot = 100; r.startVote(false); const box = r.box;
  assert.throws(() => r.handle(a, { t: 'ballot', id: a.id }), /impossible/); assert.throws(() => r.handle(a, { t: 'ballot', id: 'zz' }), /impossible/);
  for (const p of [cheat, b, c]) r.handle(p, { t: 'ballot', id: a.id }); assert.equal(r.view(a).players.find(p => p.id === b.id).answered, true); assert.ok(!('ballot' in r.view(a).players[0]));
  r.handle(a, { t: 'ballot', id: 'none' }); r.handle(d, { t: 'ballot', id: 'none' });
  assert.equal(r.phase, 'verdict'); assert.deepEqual([r.verdict.id, r.verdict.right, r.box - box], [a.id, false, 40]); assert.ok(!r.view(b).table.vote);
  r.startVote(true); assert.throws(() => r.handle(b, { t: 'ballot', id: a.id }), /impossible/); const had = b.chips;
  for (const p of [a, b, c]) r.handle(p, { t: 'ballot', id: cheat.id }); r.handle(d, { t: 'ballot', id: 'none' }); r.handle(cheat, { t: 'ballot', id: 'none' });
  assert.equal(r.verdict.right, true); r.finish('caught'); assert.equal(r.phase, 'final'); assert.equal(b.chips - had, 33); assert.equal(r.view(d).table.over.name, cheat.name); r.close();
});
test('tricheur : départ du tricheur, ou table trop vide, et partie relancée', () => {
  const x = table(4), g = x.go(); bets(x.r, x.ps); assert.equal(x.r.phase, 'deal'); x.r.handle(g.cheat, { t: 'leave' }); assert.equal(x.r.over.how, 'fled'); assert.equal(x.r.phase, 'final'); assert.ok(g.honest.every(p => p.chips === 1000)); x.r.close();
  const y = table(3, 1), h = y.go(); y.r.handle(h.honest[0], { t: 'leave' }); assert.equal(y.r.over.how, 'few'); y.r.close();
  const z = table(4); z.go(); z.r.finish('timid'); z.go(); assert.deepEqual([z.r.phase, z.r.no, z.r.on], ['bet', 0, true]); z.r.close();
});
test('tricheur : parties entières au hasard, rien ne fuit et tout doublon vient d’une triche', async () => {
  const one = async k => {
    const { r, ps, go } = table(3 + k % 3, 1 + k % 2 * (k % 3 < 2)); r.speed = 0.0005; const { cheat, honest } = go(); let seen = new Map(), pack = 0, last = -1, legal = false, hands = 0;
    r.tell = (f => t => { if (/remélang/.test(t)) legal = true; f.call(r, t); })(r.tell);
    const end = Date.now() + 40e3;
    while (r.on) {
      assert.ok(Date.now() < end, 'partie bloquée en ' + r.phase);
      for (const p of honest) { const t = r.view(p).table; assert.ok(!('cheat' in t)); if (r.phase !== 'result') for (const s of t.seats) if (s.id !== p.id || r.phase === 'deal') assert.ok(s.hands.every((h, j) => !h.hid || h.cards[0] === null)); }
      const act = (p, m) => { try { r.handle(p, m); } catch (e) { if (e.constructor.name !== 'Refus') throw e; } };
      if (r.phase === 'bet') { last = -1; for (const p of ps) if (!p.bet) act(p, { t: 'bet', amount: Math.random() < 0.05 ? 0 : 10 + Math.floor(Math.random() * 40) }); }
      else if (r.phase === 'deal') { for (const d of r.trick.offer) act(cheat, { t: 'cheat', do: d, id: r.t.seats[Math.floor(Math.random() * r.t.seats.length)].id, value: 2 + Math.floor(Math.random() * 10) }); for (const p of ps) act(p, { t: 'ready' }); }
      else if (r.phase === 'play' && r.t.seat) { const p = ps.find(x => x.id === r.t.seat.id); if (p) { act(p, { t: 'move', move: 'HHSDPR'[Math.floor(Math.random() * 6)] }); } }
      else if (r.phase === 'vote') for (const p of ps) act(p, { t: 'ballot', id: [...ps.map(x => x.id), 'none'][Math.floor(Math.random() * (ps.length + 1))] });
      if (r.phase === 'result' && last !== r.no) {
        last = r.no; hands++; if (r.pack === 1 || r.pack < pack) seen = new Map(); pack = r.pack; const fakes = r.log.filter(e => ['manche', 'preuve'].includes(e.do)).length;
        for (const c of [...r.t.dealer, ...r.t.seats.flatMap(s => s.hands.flatMap(h => h.cards))]) { const n = (seen.get(id(c)) || 0) + 1; seen.set(id(c), n); if (n > 1 && !legal) assert.ok(fakes > 0, 'doublon sans triche'); }
        for (const p of ps) act(p, { t: 'next' });
      }
      await wait(1);
    }
    assert.ok(r.no <= HANDS); assert.ok(['caught', 'escaped', 'timid'].includes(r.over.how), r.over.how); assert.equal(r.over.how === 'escaped', r.over.how !== 'caught' && r.over.spent >= QUOTA); assert.ok(hands > 0);
    for (const p of honest) assert.equal(p.w.got.filter(m => m.t === 'state' && m.room.phase !== 'final' && m.room.table?.cheat).length, 0);
    r.close(); return r.over.how;
  };
  const ends = await Promise.all(Array.from({ length: 24 }, (_, k) => one(k))); console.log(ends.join(' '));
});
test('tricheur : avec un seul jeu, les coups limites ne sont pas comptés faux', () => {
  assert.ok(accepts([6, 5], 11, 'D')); assert.ok(accepts([5, 4], 2, 'D')); assert.ok(accepts([10, 4, 2], 10, 'S')); assert.ok(accepts([7, 7], 10, 'R'));
  assert.ok(!accepts([10, 6], 10, 'S')); assert.ok(!accepts([6, 5], 11, 'S')); assert.ok(!accepts([10, 10], 5, 'P'));
});
