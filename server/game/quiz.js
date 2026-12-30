// Questions du quiz : les mêmes que l'entraînement solo, tirées et corrigées ici, côté serveur.
import bj from '../../public/js/games/blackjack.js';
import vp from '../../public/js/games/videopoker.js';
import he from '../../public/js/games/holdem.js';
import ed from '../../public/js/games/edge.js';
import ct from '../../public/js/games/count.js';
import { shuffle } from '../../public/js/util.js';

const GAMES = { bj, vp, he, ed, ct };
const some = (g, n) => { const out = []; while (out.length < n) out.push(...shuffle(g.items())); return out.slice(0, n); };
/** Liste des cases interrogées. En mélange, chaque discipline a la même part. */
export function pickItems(topic, n) {
  if (topic !== 'mix') return some(GAMES[topic], n);
  const all = Object.values(GAMES), start = Math.floor(Math.random() * all.length), size = Math.ceil(n / all.length);
  const lots = all.map(g => some(g, size));
  return shuffle(Array.from({ length: n }, (_, i) => lots[(start + i) % all.length][Math.floor(i / all.length)]));
}
export function makeQuestion(item, rules) {
  const q = GAMES[item.split(':')[0]].ask(item, { rules });
  const view = { kind: q.kind || 'choice', prompt: q.prompt, scene: q.scene, stack: !!q.stack, flash: q.flash || null,
    options: q.options?.map(({ id, label, key, cls, disabled }) => ({ id, label, key, cls, disabled: !!disabled })), hand: q.hand?.map(c => q.showCard(c)) };
  return { q, view, lead: q.flash ? 900 + q.flash.cards.length * q.flash.ms : 0 };
}
/** Réponse reçue ramenée à une forme sûre, ou undefined si elle n'a pas de sens pour cette question. */
export function cleanAnswer({ q }, a) {
  if (q.kind === 'number') return Number.isFinite(Number(a)) && String(a).trim() !== '' ? String(Number(a)) : undefined;
  if (q.kind === 'hold') return Number.isInteger(a) && a >= 0 && a < 32 ? a : undefined;
  return q.options.find(o => o.id === a && !o.disabled)?.id;
}
