// Progression : répétition espacée, XP, série de jours, badges.
import { db } from './db.js';
import { schedule, gainOf, publicItem, MASTERED } from '../public/js/engine/progress.js';

const DAY = 864e5;
const addDays = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
/** Jour local du client, accepté à un jour près de l'heure du serveur. */
export function safeDay(d) {
  const today = new Date().toISOString().slice(0, 10);
  return /^\d{4}-\d\d-\d\d$/.test(d || '') && [addDays(today, -1), today, addDays(today, 1)].includes(d) ? d : today;
}
export function streak(userId, day) {
  const days = new Set(db.prepare('SELECT DISTINCT day FROM attempts WHERE user_id = ?').pluck().all(userId));
  const doneToday = days.has(day); let n = 0, d = doneToday ? day : addDays(day, -1);
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return { days: n, doneToday };
}

const q = {
  item: db.prepare('SELECT * FROM items WHERE user_id = ? AND item = ?'),
  putItem: db.prepare(`INSERT INTO items VALUES (@user_id,@item,@box,@due_at,@seen,@correct,@lapses,@last_at)
    ON CONFLICT(user_id,item) DO UPDATE SET box=@box, due_at=@due_at, seen=@seen, correct=@correct, lapses=@lapses, last_at=@last_at`),
  attempt: db.prepare('INSERT INTO attempts(user_id,session_id,item,answer,correct,cost,ms,day,at) VALUES (?,?,?,?,?,?,?,?,?)'),
  session: db.prepare('UPDATE sessions SET total=total+1, correct=correct+?, xp=xp+?, combo=?, best_combo=MAX(best_combo,?), ended_at=? WHERE id=?'),
  xp: db.prepare('UPDATE users SET xp=xp+?, best_combo=MAX(best_combo,?) WHERE id=?'),
  addBadge: db.prepare('INSERT OR IGNORE INTO badges VALUES (?,?,?)'),
};
export const recordAttempt = db.transaction((user, session, a, day) => {
  const now = Date.now(), prev = q.item.get(user.id, a.item), due = !!prev && prev.due_at <= now;
  const next = { user_id: user.id, item: a.item, ...schedule(prev, a.correct, a.ms, now) };
  q.putItem.run(next);
  const combo = a.correct ? session.combo + 1 : 0;
  const gain = gainOf(a.correct, combo, due);
  q.attempt.run(user.id, session.id, a.item, a.answer, +a.correct, a.cost, a.ms, day, now);
  q.session.run(+a.correct, gain, combo, combo, now, session.id);
  q.xp.run(gain, combo, user.id);
  return { item: publicItem(next), gain, combo, badges: award(user.id, day) };
});

const one = (sql, ...a) => db.prepare(sql).pluck().get(...a);
const RULES = {
  first: u => one('SELECT COUNT(*) FROM attempts WHERE user_id=?', u) >= 1,
  combo10: u => one('SELECT best_combo FROM users WHERE id=?', u) >= 10,
  combo25: u => one('SELECT best_combo FROM users WHERE id=?', u) >= 25,
  days3: (u, d) => streak(u, d).days >= 3,
  days7: (u, d) => streak(u, d).days >= 7,
  days30: (u, d) => streak(u, d).days >= 30,
  hundred: u => one('SELECT COUNT(*) FROM attempts WHERE user_id=?', u) >= 100,
  thousand: u => one('SELECT COUNT(*) FROM attempts WHERE user_id=?', u) >= 1000,
  comeback: u => one('SELECT COUNT(*) FROM items WHERE user_id=? AND lapses>=2 AND box>=3', u) >= 5,
  mastery50: u => one('SELECT COUNT(*) FROM items WHERE user_id=? AND box>=?', u, MASTERED) >= 50,
  grid: u => one("SELECT COUNT(*) FROM sessions WHERE user_id=? AND mode='grid' AND total>0 AND correct=total", u) >= 1,
  exam: u => one("SELECT COUNT(*) FROM lessons WHERE user_id=? AND lesson='bj:exam' AND passed_at IS NOT NULL", u) >= 1,
  curious: u => one("SELECT COUNT(DISTINCT substr(item,1,instr(item,':')-1)) FROM items WHERE user_id=?", u) >= 5,
  table100: u => one('SELECT t_hands FROM users WHERE id=?', u) >= 100,
  coach: u => !!one('SELECT t_dec>=100 AND t_good*100>=t_dec*95 FROM users WHERE id=?', u),
};
export function award(userId, day) {
  const have = new Set(db.prepare('SELECT badge FROM badges WHERE user_id=?').pluck().all(userId)), fresh = [];
  for (const [id, ok] of Object.entries(RULES)) if (!have.has(id) && ok(userId, day)) { q.addBadge.run(userId, id, Date.now()); fresh.push(id); }
  return fresh;
}
export function snapshot(user, day) {
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(user.id), id = u.id, all = (s, ...a) => db.prepare(s).all(id, ...a);
  return {
    user: { name: u.username, xp: u.xp, bestCombo: u.best_combo, since: u.created_at, settings: JSON.parse(u.settings) },
    table: { chips: u.chips, rebuys: u.rebuys, hands: u.t_hands, dec: u.t_dec, good: u.t_good },
    streak: streak(id, day), today: one('SELECT COUNT(*) FROM attempts WHERE user_id=? AND day=?', id, day),
    items: all('SELECT * FROM items WHERE user_id=?').map(publicItem),
    lessons: all('SELECT lesson AS id, best, passed_at IS NOT NULL AS passed FROM lessons WHERE user_id=?'),
    badges: all('SELECT badge AS id, at FROM badges WHERE user_id=?'),
    sessions: all('SELECT id, game, mode, label, day, started_at AS at, ended_at AS end, total, correct, xp, best_combo AS combo FROM sessions WHERE user_id=? AND total>0 ORDER BY id DESC LIMIT 30'),
    days: all('SELECT day, COUNT(*) AS n, SUM(correct) AS ok, ROUND(AVG(CASE WHEN correct THEN MIN(ms,30000) END)) AS ms FROM attempts WHERE user_id=? AND day>=? GROUP BY day ORDER BY day', addDays(day, -27)),
  };
}
