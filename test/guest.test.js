import test from 'node:test';
import assert from 'node:assert/strict';
Object.assign(process.env, { CASIN_DB: ':memory:', DEV_LOGIN: '1', GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '', PUBLIC_URL: '' });
const { app } = await import('../server/app.js');
const { makeGuest, guestName } = await import('../public/js/guest.js');
const { cleanName } = await import('../public/js/engine/tables.js');
const srv = app.listen(0); await new Promise(r => srv.once('listening', r)); test.after(() => srv.close());
const day = new Date().toISOString().slice(0, 10);

test('invité : mêmes résultats que le serveur, sans rien y écrire', async () => {
  let jar = ''; const real = async (method, path, body) => {
    const r = await fetch(`http://127.0.0.1:${srv.address().port}/api${path}`, { method, headers: { 'content-type': 'application/json', 'x-day': day, cookie: jar }, body: JSON.stringify(body) });
    const c = r.headers.getSetCookie().at(-1); if (c) jar = c.split(';')[0]; return r.json();
  };
  await real('POST', '/auth/dev', { name: 'Jumeau' }); const g = makeGuest('Invité-1234', () => day), both = async (...a) => [await real(...a), g.call(...a)];
  const strip = s => ({ xp: s.user.xp, bestCombo: s.user.bestCombo, settings: s.user.settings, table: s.table, streak: s.streak, today: s.today, lessons: s.lessons, days: s.days.map(({ day, n, ok }) => ({ day, n, ok })), items: s.items.map(({ due, ...i }) => i).sort((a, b) => (a.id < b.id ? -1 : 1)), sessions: s.sessions.map(({ mode, total, correct, xp, combo }) => ({ mode, total, correct, xp, combo })) });
  const [s1, s2] = await both('POST', '/sessions', { game: 'bj', mode: 'free', label: 'x' }); assert.equal(s1.id, s2.id);
  for (let i = 0; i < 24; i++) { const [a, b] = await both('POST', `/sessions/${s1.id}/attempts`, { item: `bj:h:${12 + i % 5}:10`, correct: i % 9 !== 8, answer: 'S', ms: i % 4 ? 900 : 20000 }); assert.deepEqual([a.gain, a.combo, a.item.box, a.item.seen, a.item.lapses], [b.gain, b.combo, b.item.box, b.item.seen, b.item.lapses]); }
  for (const score of [90, 40]) { const [a, b] = await both('POST', `/sessions/${s1.id}/finish`, { lesson: 'bj:1', score, pass: 80 }); assert.deepEqual(strip(b.state), strip(a.state)); }
  const [q] = await both('POST', '/sessions', { game: 'bj', mode: 'grid', label: 'g' }); { const [a, b] = await both('POST', `/sessions/${q.id}/finish`, { total: 50, correct: 41 }); assert.deepEqual(strip(b.state), strip(a.state)); }
  { const [a, b] = await both('POST', '/table', { net: -1200, dec: 3, good: 2 }); assert.deepEqual(b.table, a.table); } { const [a, b] = await both('POST', '/table', { rebuy: true }); assert.deepEqual(b.table, a.table); }
  { const [a, b] = await both('PUT', '/settings', { goal: 40, rules: { h17: true, enhc: false, surr: true }, forget: ['bj:h:12:10'] }); assert.deepEqual(strip(b), strip(a)); }
  const s = g.snapshot(); s.user.xp += 500; assert.notEqual(g.snapshot().user.xp, s.user.xp); // l'affichage ne modifie pas l'état
  { const [a, b] = await both('POST', '/reset', {}); assert.equal(b.items.length, 0); assert.deepEqual(strip(b), strip(a)); }
  assert.throws(() => g.call('DELETE', '/me'), /Google/); for (let i = 0; i < 50; i++) assert.ok(cleanName(guestName()));
});
