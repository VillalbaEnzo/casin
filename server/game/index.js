// Service de jeu seul (conteneur `game`). Les tables vivent en mémoire, sans base ni compte : les invités y jouent aussi.
import { createServer } from 'node:http';
import { attach, rooms } from './hub.js';
const port = Number(process.env.PORT) || 3002;
const srv = createServer((req, res) => {
  const ok = req.url === '/health';
  res.writeHead(ok ? 200 : 404, { 'content-type': 'application/json' }).end(JSON.stringify(ok ? { ok: true, tables: rooms.size } : { error: 'Introuvable.' }));
});
attach(srv); srv.listen(port, process.env.HOST || '0.0.0.0', () => console.log(`Service de jeu sur le port ${port}`));
