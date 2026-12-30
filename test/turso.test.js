// Sauvegarde Turso. Par défaut contre un faux serveur ; TEST_TURSO_URL=http://127.0.0.1:8080 pour un vrai serveur libSQL vide.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import Database from 'better-sqlite3';
Object.assign(process.env, { CASIN_DB: ':memory:', TURSO_DATABASE_URL: '' });
const { db: model } = await import('../server/db.js');
const { attachTurso } = await import('../server/turso.js');

const remote = new Database(':memory:'); let down = false;
const val = v => v === null ? { type: 'null' } : typeof v === 'number' ? (Number.isInteger(v) ? { type: 'integer', value: String(v) } : { type: 'float', value: v }) : { type: 'text', value: v };
const srv = createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c;
  if (down) { res.statusCode = 503; return res.end(); }
  const ok = [], err = [], cond = c => !c || (c.type === 'ok' ? !!ok[c.step] : !cond(c.cond));
  for (const { stmt, condition } of JSON.parse(body).requests[0].batch.steps) {
    let r = null, e = null;
    if (cond(condition)) try {
      const s = remote.prepare(stmt.sql), a = stmt.args.map(x => (x.type === 'null' ? null : x.type === 'integer' ? BigInt(x.value) : x.value));
      r = { rows: s.reader ? s.raw().all(a).map(x => x.map(val)) : (s.run(a), []) };
    } catch (x) { e = { message: x.message }; }
    ok.push(r); err.push(e);
  }
  res.end(JSON.stringify({ results: [{ type: 'ok', response: { result: { step_results: ok, step_errors: err } } }, { type: 'ok' }] }));
});
await new Promise(r => srv.listen(0, '127.0.0.1', r)); test.after(() => srv.close());
const real = process.env.TEST_TURSO_URL, url = real || `http://127.0.0.1:${srv.address().port}`;
const schema = model.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'").pluck().all();
/** Un serveur qui démarre : base vide, puis rechargement. */
async function boot() { const db = new Database(':memory:'); schema.forEach(s => db.exec(s)); return { db, sync: await attachTurso(db, { url, every: 1e6 }) }; }
const TABLES = ['users', 'logins', 'sessions', 'attempts', 'items', 'lessons', 'badges'];
const dump = db => Object.fromEntries(TABLES.map(t => [t, db.prepare(`SELECT * FROM ${t}`).all()]));

test('Turso : tout survit à un redémarrage, corrections et suppressions comprises', async () => {
  const a = await boot(), user = a.db.prepare('INSERT INTO users(username,google_sub,created_at,chips) VALUES (?,?,?,?)');
  const u = user.run('Zoé', '111222333444555666777', Date.now(), 1012.5).lastInsertRowid, v = user.run('Léo', 'b', 1, 1000).lastInsertRowid;
  a.db.prepare('INSERT INTO logins VALUES (?,?,?)').run('h', u, Date.now());
  for (const id of [u, v]) {
    const s = a.db.prepare("INSERT INTO sessions(user_id,game,mode,label,day,started_at) VALUES (?,'bj','x','L’été','2026-01-01',5)").run(id).lastInsertRowid;
    const at = a.db.prepare('INSERT INTO attempts(user_id,session_id,item,answer,correct,cost,ms,day,at) VALUES (?,?,?,?,?,?,?,?,?)');
    a.db.transaction(() => { for (let i = 0; i < 2100; i++) at.run(id, s, 'bj:' + i, null, i % 2, i / 8, i, '2026-01-01', i); })(); // plus d'une page
    a.db.prepare('INSERT INTO items VALUES (?,?,1,2,3,4,5,6)').run(id, 'bj:h:16:10');
    a.db.prepare('INSERT OR IGNORE INTO badges VALUES (?,?,?)').run(id, 'first', 9);
  }
  await a.sync.flush();
  a.db.prepare("UPDATE users SET xp=42, username='Zoé-2' WHERE id=?").run(u); a.db.prepare("UPDATE users SET username='Zoé' WHERE id=?").run(v);
  a.db.prepare('INSERT OR IGNORE INTO badges VALUES (?,?,?)').run(u, 'first', 10);
  await a.sync.flush();
  let b = await boot(); assert.deepEqual(dump(b.db), dump(a.db)); assert.equal(b.db.prepare('SELECT COUNT(*) FROM attempts').pluck().get(), 4200);
  b.db.prepare('DELETE FROM users WHERE id=?').run(v); await b.sync.stop(); // cascade
  const c = await boot(); assert.deepEqual(dump(c.db), dump(b.db)); assert.equal(c.db.prepare('SELECT COUNT(*) FROM attempts').pluck().get(), 2100);
  assert.equal(c.db.pragma('foreign_keys', { simple: true }), 1); await c.sync.stop();
});
test('Turso : l’ancien serveur ne peut plus écrire une fois remplacé', async () => {
  const old = await boot(), next = await boot(), add = (x, n) => x.db.prepare('INSERT INTO users(username,created_at) VALUES (?,1)').run(n);
  add(next, 'Nouveau'); await next.sync.flush(); add(old, 'Fantome'); await old.sync.flush(); assert.ok(old.sync.lost); assert.ok(!next.sync.lost);
  const names = (await boot()).db.prepare('SELECT username FROM users').pluck().all(); assert.ok(names.includes('Nouveau') && !names.includes('Fantome'));
});
test('Turso : une panne ne perd rien', { skip: !!real }, async () => {
  const a = await boot(); down = true; a.db.prepare("INSERT INTO users(username,created_at) VALUES ('Panne',1)").run();
  await assert.rejects(a.sync.flush(), /503/); await assert.rejects(boot(), /503/); down = false; await a.sync.flush();
  assert.ok((await boot()).db.prepare("SELECT 1 FROM users WHERE username='Panne'").get());
});
