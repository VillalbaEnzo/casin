// Comptage Hi-Lo : 2-6 = +1, 7-9 = 0, 10-As = -1. Rang 1 (As) à 13 (Roi).
export const hilo = r => (r >= 2 && r <= 6 ? 1 : r >= 7 && r <= 9 ? 0 : -1);
export const RUNS = { run8: { n: 8, ms: 1100 }, run15: { n: 15, ms: 900 }, run26: { n: 26, ms: 700 } };
export function drawCards(n, rng = Math.random) {
  const seen = new Set(), out = [];
  while (out.length < n) { const c = Math.floor(rng() * 52); if (!seen.has(c)) { seen.add(c); out.push({ r: (c % 13) + 1, s: Math.floor(c / 13) }); } }
  return out;
}
export const countOf = cards => cards.reduce((n, c) => n + hilo(c.r), 0);
export function trueSpot(rng = Math.random) {
  const decks = [1, 1.5, 2, 3, 4, 5][Math.floor(rng() * 6)];
  let tc; do tc = Math.floor(rng() * 11) - 4; while (!tc || !Number.isInteger(tc * decks) || Math.abs(tc * decks) > 20);
  return { decks, tc, rc: tc * decks };
}
