import test from 'node:test';
import assert from 'node:assert/strict';
Object.assign(process.env, { CASIN_DB: ':memory:', GOOGLE_CLIENT_ID: 'id-test', GOOGLE_CLIENT_SECRET: 'secret-test', PUBLIC_URL: 'http://localhost:3000' });
const { db } = await import('../server/db.js');
const { app } = await import('../server/app.js');
const srv = app.listen(0); await new Promise(r => srv.once('listening', r)); test.after(() => srv.close());
const real = globalThis.fetch; let claims, sent;
globalThis.fetch = async (url, o) => {
  if (!String(url).startsWith('https://oauth2.googleapis.com/')) return real(url, o);
  sent = Object.fromEntries(o.body); return Response.json({ id_token: `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.y` });
};
const good = sub => ({ iss: 'https://accounts.google.com', aud: 'id-test', exp: Date.now() / 1000 + 600, sub, given_name: 'Zoé' });
function client() {
  const jar = new Map(), c = async (method, path, body) => {
    const r = await real(`http://127.0.0.1:${srv.address().port}/api${path}`, { method, redirect: 'manual', headers: { 'content-type': 'application/json', cookie: [...jar].map(x => x.join('=')).join('; ') }, body: body && JSON.stringify(body) });
    for (const k of r.headers.getSetCookie()) { const [n, v] = k.split(';')[0].split('='); v ? jar.set(n, v) : jar.delete(n); } return r;
  };
  c.me = async () => (await c('GET', '/me')).json();
  c.google = async (state) => { const to = new URL((await c('GET', '/auth/google')).headers.get('location')); return (await c('GET', `/auth/google/callback?code=abc&state=${state ?? to.searchParams.get('state')}`)).headers.get('location'); };
  return c;
}
/** Compte d'avant : invité ou mot de passe, avec une session encore ouverte. */
async function legacy(c, name, guest) { claims = good('tmp' + name); await c.google(); db.prepare('UPDATE users SET google_sub=NULL, is_guest=?, username=?, chips=1050 WHERE google_sub=?').run(+guest, name, 'tmp' + name); }
test('Google : compte créé, retrouvé, ancien compte repris, jetons refusés', async () => {
  const a = client(); assert.equal((await (await a('GET', '/auth/config')).json()).google, 'http://localhost:3000');
  claims = good('111'); assert.equal(await a.google(), '/?auth=ok'); assert.equal(sent.redirect_uri, 'http://localhost:3000/api/auth/google/callback'); assert.ok(sent.code_verifier);
  let me = (await a.me()).user; assert.deepEqual([me.name, (await a.me()).waiting], ['Zoé', undefined]);
  const b = client(); await b.google(); assert.equal((await b.me()).user.name, 'Zoé');
  const g = client(); await legacy(g, 'Invité-123456', true); assert.equal((await g.me()).user, null); claims = good('222'); await g.google();
  me = await g.me(); assert.equal(me.table.chips, 1050); assert.match(me.user.name, /^Zoé-\d+$/);
  const p = client(); await legacy(p, 'Paul', false); claims = good('333'); await p.google(); assert.equal((await p.me()).user.name, 'Paul');
  claims = good('444'); assert.equal(await p.google(), '/?auth=dejalie');
  const x = client(); assert.equal(await x.google('faux'), '/?auth=echec');
  claims = { ...good('555'), aud: 'autre' }; assert.equal(await x.google(), '/?auth=echec');
  claims = { ...good('555'), exp: 1 }; assert.equal(await x.google(), '/?auth=echec'); assert.equal((await x.me()).user, null);
  assert.equal((await x('POST', '/auth/dev', {})).status, 401); // l'accès de test n'existe pas quand Google est configuré
});
