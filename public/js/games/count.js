import * as ct from '../engine/count.js';
import { card, signed, nf } from '../util.js';

const NAMES = { val: 'Valeur d’une carte', duo: 'Paires de cartes', run8: 'Compte sur 8 cartes', run15: 'Compte sur 15 cartes', run26: 'Compte sur un demi-paquet', tc: 'Compte vrai' };
const all = Object.keys(NAMES).map(k => 'ct:' + k), sg = n => (n === 0 ? '0' : signed(n));
const minis = cards => `<div class="cards minis">${cards.map(c => `<span class="tagged">${card(c.r, c.s, 'mini')}<b>${sg(ct.hilo(c.r))}</b></span>`).join('')}</div>`;
function ask(item) {
  const k = item.split(':')[1];
  if (k === 'val') {
    const [c] = ct.drawCards(1), v = ct.hilo(c.r);
    return { item, title: NAMES[k], prompt: 'Combien vaut cette carte ?', scene: `<div class="cards">${card(c.r, c.s, 'big')}</div>`, options: [[1, '+1'], [0, '0'], [-1, '−1']].map(([id, label], i) => ({ id: String(id), label, key: String(i + 1) })), right: sg(v), ok: a => a === String(v), cost: () => null, memo: '2 à 6 : +1. 7 à 9 : 0. 10 à As : −1.', explain: () => '<p>Les petites cartes parties laissent un sabot riche en 10 et en As : c’est bon pour toi, donc +1. L’inverse pour les grosses.</p>' };
  }
  if (k === 'tc') {
    const s = ct.trueSpot();
    return { item, kind: 'number', title: NAMES[k], prompt: 'Quel est le compte vrai ?', scene: `<div class="ticket"><dl class="facts"><div><dt>Compte courant</dt><dd>${sg(s.rc)}</dd></div><div><dt>Jeux restants dans le sabot</dt><dd>${nf(s.decks, 1)}</dd></div></dl></div>`, right: sg(s.tc), ok: a => +a === s.tc, cost: () => null, memo: 'Compte vrai = compte courant ÷ jeux restants.', explain: () => `<p class="formula">${sg(s.rc)} ÷ ${nf(s.decks, 1)} = ${sg(s.tc)}</p><p>Un +6 avec cinq jeux à venir ne veut presque rien dire. Avec un seul jeu, c’est énorme.</p>` };
  }
  const run = ct.RUNS[k], cards = ct.drawCards(run ? run.n : 2), v = ct.countOf(cards);
  return { item, kind: 'number', title: NAMES[k], prompt: 'Quel est le compte ?', scene: run ? '' : `<div class="cards">${cards.map(c => card(c.r, c.s)).join('')}</div>`, flash: run && { ms: run.ms, cards: cards.map(c => card(c.r, c.s, 'big')) }, right: sg(v), ok: a => +a === v, cost: () => null, memo: 'Annule les paires +1 / −1 au passage : tu ne comptes que ce qui reste.', explain: () => minis(cards) };
}
export default {
  id: 'ct', name: 'Comptage Hi-Lo', mark: '★', short: 'Garder le fil du sabot, carte après carte.',
  edge: 'La suite logique du blackjack, à aborder une fois la table maîtrisée.',
  items: () => all, ask,
  lessons: () => [
    { id: 'ct:values', title: 'Trois valeurs', goal: 'Lire une carte en un clin d’œil', n: 12, pool: ['ct:val', 'ct:duo'], slides: [
      ['Pourquoi compter ?', '<p>Un sabot riche en 10 et en As favorise le joueur : plus de blackjacks payés 3 pour 2, et un croupier qui saute davantage. Compter, c’est suivre cette richesse.</p>'],
      ['Le système Hi-Lo', '<table class="plain"><tbody><tr><td>2, 3, 4, 5, 6</td><td>+1</td></tr><tr><td>7, 8, 9</td><td>0</td></tr><tr><td>10, V, D, R, A</td><td>−1</td></tr></tbody></table><p>Un paquet complet revient toujours à zéro.</p>'],
      ['Ce qu’il faut savoir', '<p>Compter de tête n’est pas illégal, mais les casinos peuvent refuser de te servir. L’avantage obtenu est mince, demande des centaines d’heures et une bankroll solide. Prends-le comme un exercice mental.</p>']] },
    { id: 'ct:running', title: 'Le compte courant', goal: 'Tenir 8, puis 15 cartes', n: 6, pool: ['ct:run8', 'ct:run15', 'ct:duo'], slides: [['Regroupe, n’additionne pas', '<p>Un 5 et un roi côte à côte : +1 −1 = 0, tu les ignores. Avec l’habitude, tu ne vois plus des cartes mais des paires qui s’annulent.</p>']] },
    { id: 'ct:true', title: 'Le compte vrai', goal: 'Ramener au nombre de jeux restants', n: 8, pool: ['ct:tc', 'ct:run8'], slides: [['Tout dépend de ce qui reste', '<p class="formula">compte vrai = compte courant ÷ jeux restants</p><p>À partir de +2 environ, l’avantage passe du côté du joueur.</p>']] },
  ],
  modes: [{ id: 'free', name: 'Tout mélanger', desc: 'Valeurs, suites et compte vrai.', n: 10 }, { id: 'run', name: 'Suites rapides', desc: '8, 15 puis 26 cartes.', n: 5, pool: () => ['ct:run8', 'ct:run15', 'ct:run26'] }],
  itemName: id => NAMES[id.split(':')[1]],
};
