// Répétition espacée et XP : calculs purs, partagés entre le serveur (comptes) et le navigateur (invités).
const MIN = 6e4, DAY = 864e5;
// Délai avant la prochaine révision selon la boîte (Leitner).
export const INTERVALS = [0, 10 * MIN, DAY, 3 * DAY, 8 * DAY, 21 * DAY];
export const MASTERED = 4;
const SLOW = 15000; // au-delà, la réponse est juste mais pas encore automatique

/** Nouvel état d'une case après une réponse. */
export function schedule(prev, correct, ms, now) {
  const p = prev || { box: 0, due_at: 0, seen: 0, correct: 0, lapses: 0 };
  let { box, due_at } = p;
  if (!correct) { box = p.box > 3 ? 2 : 1; due_at = now + INTERVALS[1]; }
  else if (!prev) { box = ms > SLOW ? 1 : 2; due_at = now + INTERVALS[box]; }
  else if (now >= p.due_at) { if (ms <= SLOW) box = Math.min(5, p.box + 1); due_at = now + INTERVALS[box]; }
  // juste mais en avance : on ne promeut pas, sinon le bachotage fausserait la maîtrise
  return { box, due_at, seen: p.seen + 1, correct: p.correct + (correct ? 1 : 0), lapses: p.lapses + (!correct && prev ? 1 : 0), last_at: now };
}
export const gainOf = (correct, combo, due) => (correct ? 10 + Math.min(10, Math.floor(combo / 3) * 2) + (due ? 5 : 0) : 2);
export const publicItem = i => ({ id: i.item, box: i.box, due: i.due_at, seen: i.seen, correct: i.correct, lapses: i.lapses });
