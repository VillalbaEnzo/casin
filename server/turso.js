// Sauvegarde dans Turso (SQLite hébergé), pour les hébergeurs dont le disque est effacé à chaque redémarrage.
// La base de travail reste en mémoire : les requêtes ne passent jamais par le réseau, le jeu n'attend donc pas.
// Au démarrage, tout est rechargé depuis Turso ; ensuite chaque ligne modifiée y est recopiée dans la seconde.
import { randomUUID } from 'node:crypto';

const PAGE = 2000, LOT = 200, STALE = 5 * 60e3;
const wait = ms => new Promise(r => setTimeout(r, ms));
const enc = v => v === null ? { type: 'null' } : typeof v === 'number' ? (Number.isInteger(v) ? { type: 'integer', value: String(v) } : { type: 'float', value: v }) : { type: 'text', value: String(v) };
const dec = c => (c.type === 'null' ? null : c.type === 'integer' ? Number(c.value) : c.value);

/** Exécute des requêtes [sql, ...valeurs] dans une seule transaction ; renvoie les lignes de chacune. */
function client(url, token) {
  const endpoint = url.replace(/^(libsql|turso):/, 'https:').replace(/\/+$/, '') + '/v2/pipeline';
  return async stmts => {
    const all = [['BEGIN IMMEDIATE'], ...stmts, ['COMMIT']];
    const steps = all.map(([sql, ...args], i) => ({ stmt: { sql, args: args.map(enc) }, ...(i && { condition: { type: 'ok', step: i - 1 } }) }));
    steps.push({ stmt: { sql: 'ROLLBACK' }, condition: { type: 'not', cond: { type: 'ok', step: all.length - 1 } } });
    const r = await fetch(endpoint, { method: 'POST', signal: AbortSignal.timeout(15e3),
      headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) },
      body: JSON.stringify({ baton: null, requests: [{ type: 'batch', batch: { steps } }, { type: 'close' }] }) });
    if (!r.ok) throw new Error(`Turso a répondu ${r.status}${r.status === 401 ? ' (jeton refusé)' : ''}`);
    const out = (await r.json()).results[0];
    if (out.type !== 'ok') throw new Error(out.error?.message || 'lot refusé');
    const { step_results: res, step_errors: err } = out.response.result, bad = err.find(Boolean);
    if (bad || !res[all.length - 1]) throw new Error(bad?.message || 'transaction non validée');
    return stmts.map((_, i) => res[i + 1].rows.map(row => row.map(dec)));
  };
}

/** Relie `db` (base locale vide, tables déjà créées) à Turso. Échoue si le rechargement est impossible. */
export async function attachTurso(db, { url, token, every = 1000, onLost = () => {} }) {
  const run = client(url, token), me = randomUUID();
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").pluck().all().map(name => {
    const info = db.pragma(`table_info(${name})`);
    return { name, info, cols: info.map(c => c.name), pk: info.filter(c => c.pk).sort((a, b) => a.pk - b.pk).map(c => c.name) };
  });

  // Copie sans contrainte ni clé étrangère : la base locale les a déjà vérifiées, l'ordre d'envoi est alors libre.
  const known = await run([
    ...tables.map(t => [`CREATE TABLE IF NOT EXISTS ${t.name}(${t.info.map(c => `${c.name} ${c.type}`).join(', ')}, PRIMARY KEY(${t.pk}))`]),
    ['CREATE TABLE IF NOT EXISTS _writer(id INTEGER PRIMARY KEY, token TEXT NOT NULL)'],
    ...tables.map(t => [`SELECT name FROM pragma_table_info('${t.name}')`]),
  ]).then(r => r.slice(tables.length + 1).map(rows => rows.flat()));
  const added = tables.flatMap((t, i) => t.info.filter(c => !known[i].includes(c.name)).map(c =>
    [`ALTER TABLE ${t.name} ADD COLUMN ${c.name} ${c.type}${c.dflt_value === null ? '' : ' DEFAULT ' + c.dflt_value}`]));
  // Un seul serveur écrit à la fois. Pendant un déploiement, l'ancien tourne encore un moment : il perd la main ici,
  // sinon les deux attribueraient les mêmes numéros de compte.
  await run([...added, ['INSERT INTO _writer VALUES (1,?) ON CONFLICT(id) DO UPDATE SET token=excluded.token', me]]);

  db.pragma('foreign_keys = OFF');
  for (const { name, cols, pk } of tables) {
    const put = db.prepare(`INSERT INTO ${name}(${cols}) VALUES (${cols.map(() => '?')})`);
    const at = pk.map(k => cols.indexOf(k));
    for (let last = null; ;) {
      const [rows] = await run([[`SELECT ${cols} FROM ${name} ${last ? `WHERE (${pk}) > (${pk.map(() => '?')})` : ''} ORDER BY ${pk} LIMIT ${PAGE}`, ...(last || [])]]);
      db.transaction(() => rows.forEach(r => put.run(r)))();
      if (rows.length < PAGE) break;
      last = at.map(i => rows.at(-1)[i]);
    }
  }
  db.pragma('foreign_keys = ON');

  // Déclencheurs temporaires : ils notent la clé de chaque ligne touchée, suppressions en cascade comprises.
  db.exec('CREATE TEMP TABLE dirty(seq INTEGER PRIMARY KEY AUTOINCREMENT, tbl TEXT NOT NULL, key TEXT NOT NULL)');
  for (const { name, pk } of tables) for (const [op, row] of [['INSERT', 'NEW'], ['UPDATE', 'NEW'], ['DELETE', 'OLD']])
    db.exec(`CREATE TEMP TRIGGER t_${name}_${op} AFTER ${op} ON main.${name} BEGIN
      INSERT INTO dirty(tbl,key) VALUES ('${name}', json_array(${pk.map(k => `${row}.${k}`)})); END`);
  const todo = db.prepare('SELECT tbl, key, MAX(seq) AS seq FROM dirty GROUP BY tbl, key ORDER BY seq LIMIT ' + LOT);
  const done = db.prepare('DELETE FROM dirty WHERE tbl=? AND key=? AND seq<=?');
  const mine = '(SELECT token FROM _writer WHERE id=1)=?';
  const sql = Object.fromEntries(tables.map(({ name, cols, pk }) => {
    const rest = cols.filter(c => !pk.includes(c)), where = pk.map(k => `${k}=?`).join(' AND ');
    return [name, { read: db.prepare(`SELECT ${cols} FROM ${name} WHERE ${where}`).raw(),
      put: `INSERT INTO ${name}(${cols}) SELECT ${cols.map(() => '?')} WHERE ${mine} ON CONFLICT(${pk}) DO UPDATE SET ${rest.map(c => `${c}=excluded.${c}`)}`,
      del: `DELETE FROM ${name} WHERE ${where} AND ${mine}` }];
  }));

  let busy = null, lostAt = 0, failed = false;
  async function push() {
    for (let rows; !lostAt && (rows = todo.all()).length;) {
      const stmts = rows.map(({ tbl, key }) => { const k = JSON.parse(key), row = sql[tbl].read.get(k); return row ? [sql[tbl].put, ...row, me] : [sql[tbl].del, ...k, me]; });
      const res = await run([...stmts, ['SELECT token FROM _writer WHERE id=1']]);
      if (res.at(-1)[0]?.[0] !== me) { lostAt = Date.now(); console.warn('Turso : un autre serveur a pris le relais, celui-ci n’enregistre plus rien.'); return; }
      db.transaction(() => rows.forEach(r => done.run(r.tbl, r.key, r.seq)))();
    }
    if (failed) { failed = false; console.log('Turso : sauvegarde rétablie.'); }
  }
  /** Envoie tout ce qui attend. En cas d'échec, rien n'est perdu : l'envoi suivant reprend. */
  const flush = () => (busy ||= push().finally(() => (busy = null)));
  const timer = setInterval(() => {
    // Toujours là longtemps après le relais : le nouveau serveur n'a pas remplacé celui-ci, il faut repartir de Turso.
    if (lostAt) { if (Date.now() - lostAt > STALE) { clearInterval(timer); onLost(); } return; }
    flush().catch(e => { if (!failed) console.error('Turso : sauvegarde en attente,', e.message); failed = true; });
  }, every);
  timer.unref();
  return { flush, get lost() { return !!lostAt; }, async stop() { clearInterval(timer); await busy?.catch(() => {}); await flush(); } };
}

/** Branche la base du serveur : arrêt net si elle est injoignable au démarrage, dernier envoi à l'arrêt. */
export async function startTurso(db, url, token) {
  const sync = await attachTurso(db, { url, token, onLost: () => process.exit(1) }).catch(e => {
    // Surtout ne pas démarrer avec une base vide : les nouveaux comptes écraseraient les anciens.
    console.error('Turso injoignable, démarrage annulé :', e.message, e.cause?.code || ''); process.exit(1);
  });
  console.log('Turso : comptes rechargés, sauvegarde active.');
  for (const sig of ['SIGTERM', 'SIGINT']) process.once(sig, async () => {
    for (let i = 0; i < 5; i++) try { await sync.stop(); process.exit(0); } catch (e) { console.error('Turso : dernier envoi échoué,', e.message); await wait(1000); }
    process.exit(1);
  });
}
