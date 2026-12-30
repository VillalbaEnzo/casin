// Porte d'entrée temps réel : codes de table, connexions WebSocket, limites d'usage.
import { randomInt } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { TABLES, cleanCode } from '../../public/js/engine/tables.js';
import { makeRoom, Refus } from './room.js';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sans I, L, O, 0, 1 : faciles à confondre à l'oral
const IDLE = 15 * 60e3, MAX_ROOMS = 500;
export const rooms = new Map();
function newCode() { let c; do c = Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(''); while (rooms.has(c)); return c; }

const hits = new Map();
function limit(key, max, windowMs) {
  const now = Date.now(), list = (hits.get(key) || []).filter(t => now - t < windowMs);
  if (hits.size > 5000) hits.clear();
  if (list.length >= max) throw new Refus('Trop d’essais. Réessaie dans quelques minutes.');
  list.push(now); hits.set(key, list);
}
const find = code => rooms.get(cleanCode(code)) || (() => { throw new Refus('Aucune table ouverte avec ce code.'); })();
const sit = (ws, room, p) => { if (ws.seat && ws.seat.p !== p) ws.seat.room.disconnect(ws.seat.p); ws.seat = { room, p }; room.connect(p, ws); return { code: room.code, token: p.token, name: p.name }; };

const calls = {
  peek(ws, m) {
    limit('peek' + ws.ip, 60, 6e5); const r = find(m.code);
    return { code: r.code, game: r.game, side: r.side, host: r.host?.name, players: r.people.length, bots: r.here.length - r.people.length, max: r.s.max, locked: r.locked, started: r.phase !== 'lobby' };
  },
  create(ws, m) {
    limit('create' + ws.ip, 30, 6e5);
    if (!Object.hasOwn(TABLES, m.game)) throw new Refus('Jeu inconnu.');
    if (rooms.size >= MAX_ROOMS) throw new Refus('Trop de tables ouvertes en ce moment. Réessaie plus tard.');
    const room = makeRoom(newCode(), m.game, m.settings), p = room.add(m.name); // un pseudo refusé n'ouvre pas de table
    room.addBots(m.bots, m.level); rooms.set(room.code, room); const seat = sit(ws, room, p);
    if (m.start) room.admin(p, { do: 'start' }); // partie immédiate, sans passer par le salon d'attente
    return seat;
  },
  join(ws, m) { limit('join' + ws.ip, 60, 6e5); const r = find(m.code); return sit(ws, r, r.add(m.name)); },
  resume(ws, m) {
    limit('resume' + ws.ip, 300, 6e5); const r = find(m.code), p = r.here.find(x => x.token === m.token);
    if (!p) throw new Refus('Ta place n’est plus réservée à cette table.');
    return sit(ws, r, p);
  },
};

export function attach(server, { trustProxy = process.env.TRUST_PROXY === '1' } = {}) {
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192 });
  wss.on('error', () => {}); // les erreurs d'écoute sont traitées par le serveur HTTP
  wss.on('connection', (ws, req) => {
    ws.ip = (trustProxy && (req.headers['x-real-ip'] || req.headers['cf-connecting-ip'])) || req.socket.remoteAddress; ws.alive = true; ws.seat = null;
    ws.push = m => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m)); };
    let budget = 40, last = Date.now();
    ws.on('pong', () => (ws.alive = true)); ws.on('error', () => {});
    ws.on('close', () => { if (ws.seat) ws.seat.room.disconnect(ws.seat.p); ws.seat = null; });
    ws.on('message', raw => {
      const now = Date.now(); budget = Math.min(40, budget + (now - last) / 50); last = now;
      if (--budget < 0) return ws.close(1008, 'Trop de messages');
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m !== 'object') return;
      const re = Number.isInteger(m.re) ? m.re : undefined;
      try {
        if (Object.hasOwn(calls, m.t)) return ws.push({ re, data: calls[m.t](ws, m) });
        if (!ws.seat) throw new Refus('Tu n’es assis à aucune table.');
        ws.push({ re, data: ws.seat.room.handle(ws.seat.p, m) || {} });
      } catch (e) {
        if (!(e instanceof Refus)) console.error(e);
        ws.push({ re, error: e instanceof Refus ? e.message : 'Erreur du serveur.' });
      }
    });
  });
  const beat = setInterval(() => {
    for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); }
    for (const [code, r] of rooms) if (!r.people.length || r.idle > IDLE) { r.close(); rooms.delete(code); }
  }, 25e3);
  beat.unref(); wss.on('close', () => clearInterval(beat));
  return wss;
}
