import * as vp from '../engine/videopoker.js';
import { card, rank13, nf } from '../util.js';

const show = (c, cls) => card(rank13(c >> 2), c & 3, cls);
const byId = Object.fromEntries(vp.CATS.map(c => [c[0], c]));
const payTable = () => `<table class="plain"><thead><tr><th>Main finale</th><th>Paie</th></tr></thead><tbody>${[...vp.HANDS.keys()].slice(1).reverse().map(i => `<tr><td>${vp.HANDS[i]}</td><td>${vp.PAY[i]}</td></tr>`).join('')}</tbody></table>`;
const ladder = (from, to) => `<ol class="ladder" start="${from + 1}">${vp.CATS.slice(from, to).map(c => `<li><b>${c[1]}</b><span>${c[2]}</span></li>`).join('')}</ol>`;
const ids = a => a.map(c => 'vp:hold:' + c);

function ask(item) {
  const cat = item.split(':')[2], { hand, ev, mask } = vp.handFor(cat), top = ev[mask];
  const value = m => nf(ev[m] * 100, 1), good = a => a != null && top - ev[a] < 1e-9;
  return {
    item, kind: 'hold', prompt: 'Quelles cartes gardes-tu ?', title: byId[cat][1], hand, showCard: show,
    scene: '', right: mask ? hand.filter((_, i) => mask >> i & 1).map(c => show(c, 'mini')).join('') : 'tout jeter',
    ok: good, cost: a => (a == null ? null : top - ev[a]), memo: `Priorité n° ${vp.CATS.findIndex(c => c[0] === cat) + 1} : ${byId[cat][1].toLowerCase()}.`,
    explain: a => `<p>${byId[cat][2]}</p>${a != null && !good(a) ? `<p class="cost">Pour 100 jetons misés, ton choix en rend ${value(a)} en moyenne, le meilleur ${value(mask)}.</p>` : `<p class="cost">Ce choix rend en moyenne ${value(mask)} jetons pour 100 misés.</p>`}`,
  };
}
export default {
  id: 'vp', name: 'Vidéo poker', mark: '♦', short: 'Valets ou mieux : quelles cartes garder ?',
  edge: 'Table 9/6 et jeu parfait : la maison ne garde que 0,46 %.',
  items: () => ids(['made', 'hp', '2p', 'lp', '4fl', '4st', '4rf', '4sf', '3rf', '2hi', '1hi', 'none', '2sh', 't+', '3sf', 'pat']), ask,
  lessons: () => [
    { id: 'vp:base', title: 'La machine et ses gains', goal: 'Garder ce qui paie déjà', n: 8, pool: ids(['pat', 'made', '2p', 'hp']), slides: [
      ['Cinq cartes, un seul échange', '<p>Tu reçois cinq cartes, tu gardes celles que tu veux, le reste est remplacé une fois. Ta main finale est payée selon un barème fixe : aucun adversaire, aucun bluff.</p>'],
      ['Vérifie toujours le barème', `<p>Cherche une machine <b>9/6</b> : 9 pour un full, 6 pour une couleur. Une 8/5 coûte environ six fois plus cher au joueur.</p>${payTable()}`],
      ['Une main faite se garde', `<p>Presque toujours. La paire de valets ou mieux rembourse la mise, donc elle compte.</p>`]] },
    { id: 'vp:draw', title: 'Paires contre tirages', goal: 'Classer les choix du milieu', n: 10, pool: ids(['hp', '4fl', 'lp', '4st', '2p']), slides: [
      ['L’échelle à retenir', '<p>Quand deux options existent dans la même main, on prend la plus haute de l’échelle :</p><ol class="ladder"><li><b>Paire haute</b></li><li><b>4 cartes vers la couleur</b></li><li><b>Petite paire</b></li><li><b>4 cartes vers une quinte ouverte</b></li></ol>'],
      ['Deux erreurs classiques', '<p><b>Garder une carte haute avec une petite paire.</b> Tu perds une chance de brelan pour presque rien.</p><p><b>Chasser une quinte à trou.</b> Seulement 4 cartes la complètent : on laisse tomber.</p>']] },
    { id: 'vp:royal', title: 'Le chemin de la royale', goal: 'Quand casser une main faite', n: 10, pool: ids(['4rf', '4sf', '3rf', 'made', 'hp', '4fl']), slides: [
      ['800 fois la mise', '<p>La quinte flush royale pèse à elle seule près de 2 % du retour de la machine. Avec <b>quatre cartes</b> vers elle, on casse même une couleur ou une paire haute. Avec trois, on garde la paire haute.</p>'],
      ['Attention à la mise', '<p>Sur la plupart des machines, la royale ne paie 800 fois qu’avec la mise maximale de 5 pièces. Sinon, elle paie 250 fois et cette stratégie n’est plus tout à fait la bonne.</p>']] },
    { id: 'vp:junk', title: 'Quand il n’y a presque rien', goal: 'Cartes hautes et mains vides', n: 12, pool: ids(['2sh', '3sf', '2hi', 't+', '1hi', 'none']), slides: [
      ['Le bas de l’échelle', ladder(10, 16)]] },
    { id: 'vp:exam', title: 'L’examen', goal: '20 mains, 85 % pour valider', n: 20, pass: 85, pool: ids(vp.CATS.map(c => c[0])), slides: [['L’échelle complète', ladder(0, 16)]] },
  ],
  modes: [{ id: 'free', name: 'Entraînement libre', desc: 'Toutes les situations, dosées selon tes erreurs.', n: 15 }],
  itemName: id => byId[id.split(':')[2]][1],
};
