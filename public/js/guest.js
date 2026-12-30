// Mode invité : mêmes réponses que l'API, mais tout reste dans la mémoire de l'onglet. Rien n'est envoyé ni conservé.
import { schedule, gainOf, publicItem } from './engine/progress.js';

export const guestName = () => 'Invité-' + (1000 + Math.floor(Math.random() * 9000));
export function makeGuest(name, today) {
  let G; const items = new Map(), lessons = new Map(), sessions = new Map(); let n = 0;
  const settings = {}, reset = () => { G = { xp: 0, bestCombo: 0, table: { chips: 1000, rebuys: 0, hands: 0, dec: 0, good: 0 }, days: new Map() }; items.clear(); lessons.clear(); sessions.clear(); };
  reset(); const since = Date.now();
  const snapshot = () => structuredClone({
    guest: true, user: { name, xp: G.xp, bestCombo: G.bestCombo, since, settings }, table: G.table,
    streak: { days: G.days.size ? 1 : 0, doneToday: G.days.has(today()) }, today: G.days.get(today())?.n || 0,
    items: [...items.values()].map(publicItem), lessons: [...lessons.values()], badges: [],
    sessions: [...sessions.values()].filter(s => s.total).reverse().slice(0, 30), days: [...G.days.values()],
  });
  const calls = {
    'PUT /settings'(b) { const { forget, ...s } = b; Object.assign(settings, s); for (const i of forget || []) items.delete(i); return snapshot(); },
    'POST /sessions'(b) { const s = { id: ++n, ...b, day: today(), at: Date.now(), end: null, total: 0, correct: 0, xp: 0, now: 0, combo: 0 }; sessions.set(s.id, s); return { id: s.id }; },
    attempts(s, a) {
      const now = Date.now(), prev = items.get(a.item), due = !!prev && prev.due_at <= now, next = { item: a.item, ...schedule(prev, a.correct, a.ms, now) };
      const combo = (s.now = a.correct ? s.now + 1 : 0), gain = gainOf(a.correct, combo, due), day = today(), d = G.days.get(day) || { day, n: 0, ok: 0 };
      items.set(a.item, next); d.n++; d.ok += +a.correct; G.days.set(day, d); G.xp += gain; G.bestCombo = Math.max(G.bestCombo, combo);
      s.total++; s.correct += +a.correct; s.xp += gain; s.combo = Math.max(s.combo, combo); s.end = now;
      return { item: publicItem(next), gain, combo, badges: [] };
    },
    finish(s, b) {
      if (s.mode === 'grid' && !s.total && b.total) { s.total = b.total; s.correct = b.correct; s.xp = Math.round(b.correct / 2); s.end = Date.now(); G.xp += s.xp; }
      if (b.lesson) { const l = lessons.get(b.lesson); lessons.set(b.lesson, { id: b.lesson, best: Math.max(l?.best || 0, b.score), passed: +(l?.passed || b.score >= b.pass) }); }
      return { badges: [], state: snapshot() };
    },
    'POST /table'(b) {
      const t = G.table;
      if (b.rebuy) { t.chips = 1000; t.rebuys++; } else { t.chips = Math.max(0, t.chips + (b.net || 0)); t.hands++; t.dec += b.dec || 0; t.good += b.good || 0; }
      return { table: { ...t }, badges: [] };
    },
    'POST /reset'() { reset(); return snapshot(); },
  };
  return {
    snapshot,
    call(method, path, body = {}) {
      const m = path.match(/^\/sessions\/(\d+)\/(attempts|finish)$/), s = m && sessions.get(+m[1]), fn = calls[`${method} ${path}`];
      if (m) { if (!s) throw new Error('Séance introuvable.'); return calls[m[2]](s, body); }
      if (!fn) throw new Error('Il faut un compte Google pour cela.');
      return fn(body);
    },
  };
}
