import test from 'node:test';
import assert from 'node:assert/strict';
Object.assign(process.env, { CASIN_DB: ':memory:', DEV_LOGIN: '1', GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '', PUBLIC_URL: '' });
const { app } = await import('../server/app.js');
const { db } = await import('../server/db.js');
const { schedule, INTERVALS } = await import('../public/js/engine/progress.js');
const srv = app.listen(0); await new Promise(r => srv.once('listening', r));
test.after(() => srv.close());
const client = () => { let jar = ''; return async (method, path, body) => {
  const r = await fetch(`http://127.0.0.1:${srv.address().port}/api${path}`, { method, headers: { 'content-type': 'application/json', cookie: jar }, body: body && JSON.stringify(body) });
  const c = r.headers.getSetCookie().at(-1); if (c) jar = c.split(';')[0];
  return { status: r.status, ...(await r.json()) };
}; };

test('connexion de test, séance, reconnexion : la progression suit', async () => {
  const a = client();
  assert.equal((await a('GET', '/me')).user, null);
  assert.equal((await a('POST', '/sessions', { game: 'bj', mode: 'free' })).status, 401);
  for (const old of ['guest', 'register', 'login']) assert.equal((await a('POST', '/auth/' + old, { username: 'Zoé', password: 'motdepasse' })).status, 401); // supprimés
  assert.equal((await a('POST', '/auth/dev', { name: 'Zoé' })).user.name, 'Test-Zoé');
  const { id } = await a('POST', '/sessions', { game: 'bj', mode: 'free', label: 'x' });
  const r = await a('POST', `/sessions/${id}/attempts`, { item: 'bj:h:16:10', correct: true, answer: 'R', ms: 2000 });
  assert.equal(r.item.box, 2); assert.equal(r.gain, 10); assert.deepEqual(r.badges, ['first']);
  await a('POST', `/sessions/${id}/attempts`, { item: 'bj:h:16:9', correct: false, answer: 'S', ms: 2000, cost: 0.1 });
  const f = await a('POST', `/sessions/${id}/finish`, { lesson: 'bj:1', score: 90, pass: 80 });
  assert.equal(f.state.lessons[0].passed, 1);
  assert.equal(f.state.user.xp, 12);
  await a('POST', '/auth/logout', {}); assert.equal((await a('GET', '/me')).user, null);
  const back = await a('POST', '/auth/dev', { name: 'Zoé' });
  assert.equal(back.items.length, 2); assert.equal(back.streak.days, 1); assert.equal(back.today, 2);
  const b = client(); await b('POST', '/auth/dev', { name: 'Bob' });
  assert.equal((await b('POST', `/sessions/${id}/attempts`, { item: 'bj:h:16:9', correct: true })).status, 404);
  const s = await a('PUT', '/settings', { rules: { h17: true, enhc: true, surr: true }, forget: ['bj:h:16:10'] });
  assert.deepEqual(s.user.settings.rules, { h17: true, enhc: true, surr: false }); assert.equal(s.items.length, 1);
  await a('POST', '/table', { net: -100, dec: 3, good: 2 });
  assert.equal((await a('GET', '/me')).table.chips, 900);
  assert.equal((await a('POST', '/reset', {})).items.length, 0);
  await a('DELETE', '/me', {}); assert.equal((await a('GET', '/me')).user, null);
});
test('un ancien compte sans Google ne donne plus accès, mais garde sa progression', async () => {
  const a = client(); await a('POST', '/auth/dev', { name: 'Ancien' });
  db.prepare("UPDATE users SET google_sub=NULL, is_guest=1, xp=2136 WHERE google_sub='dev:Ancien'").run();
  const me = await a('GET', '/me'); assert.deepEqual([me.user, me.waiting.xp], [null, 2136]);
  assert.equal((await a('POST', '/sessions', { game: 'bj', mode: 'free' })).status, 401);
  assert.equal((await a('POST', '/auth/dev', {})).user.xp, 2136);
});
test('répétition espacée', () => {
  let s = schedule(null, true, 1000, 0); assert.equal(s.box, 2);
  assert.equal(schedule(s, true, 1000, 5).box, 2);            // en avance : pas de promotion
  s = schedule(s, true, 1000, INTERVALS[2]); assert.equal(s.box, 3);
  assert.equal(schedule(s, true, 20000, s.due_at).box, 3);    // juste mais lent
  assert.equal(schedule(s, false, 1000, s.due_at).box, 1);
});
