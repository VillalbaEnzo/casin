// Avec un seul jeu de 52 cartes, quelques cases limites changent un peu (0,06 mise d'écart au plus).
// Le tableau de l'entraînement reste la référence ; ces coups-là sont acceptés aussi.
// Calcul exact, en retirant du paquet les cartes de la main et celle du croupier, pour un croupier à carte cachée.
import { handValue } from './blackjack.js';

const PLUS = {
  'h:8:5': 'D', 'h:8:6': 'D', 'h:9:2': 'D', 'h:11:11': 'D', 'h:15:10': 'H', 'h:16:9': 'H',
  's:13:4': 'D', 's:14:4': 'D', 's:17:2': 'D', 's:18:2': 'S', 's:18:11': 'S', 's:19:6': 'D',
  'p:3:8': 'P', 'p:4:4': 'P', 'p:6:7': 'P', 'p:7:8': 'P', 'p:7:10': 'SR', 'p:7:11': 'R', 'p:8:11': 'P',
};
const MORE = { 'h:12:3': 'S', 'h:16:10': 'S' }; // à trois cartes ou plus
export function accepts(cards, up, mv) {
  const { total, soft } = handValue(cards);
  if (cards.length > 2) return !soft && !!MORE[`h:${total}:${up}`]?.includes(mv);
  const key = cards[0] === cards[1] ? `p:${cards[0]}` : `${soft ? 's' : 'h'}:${total}`;
  return !!PLUS[`${key}:${up}`]?.includes(mv);
}
