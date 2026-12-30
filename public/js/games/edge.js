import * as ed from '../engine/edge.js';
import { nf, pick, shuffle } from '../util.js';

const B = Object.keys(ed.BETS), ids = (t, a) => a.map(x => `ed:${t}:${x}`);
const label = b => `${ed.BETS[b].approx ? '≈ ' : ''}${nf(ed.BETS[b].edge, 2)} %`;
const compare = (a, b) => { const m = Math.max(ed.BETS[a].edge, ed.BETS[b].edge); return `<div class="hbars">${[a, b].map(x => `<div><span>${ed.BETS[x].game} : ${ed.BETS[x].name}</span><i style="width:${ed.BETS[x].edge / m * 100}%"></i><b>${label(x)}</b></div>`).join('')}</div>`; };
export const allBets = () => { const m = 16.67; return `<div class="hbars all">${B.map(x => `<div><span><b>${ed.BETS[x].name}</b> ${ed.BETS[x].game}</span><i style="width:${ed.BETS[x].edge / m * 100}%"></i><b>${label(x)}</b></div>`).join('')}</div>`; };

function ask(item) {
  const [, t, k] = item.split(':');
  if (t === 'myth') { const m = ed.MYTHS[k]; return { item, title: 'Vrai ou faux', prompt: 'Vrai ou faux ?', scene: `<blockquote>${m.q}</blockquote>`, options: [{ id: 'true', label: 'Vrai', key: 'V' }, { id: 'false', label: 'Faux', key: 'F' }], right: m.a ? 'Vrai' : 'Faux', ok: a => a === String(m.a), cost: () => null, memo: m.why.split('.')[0] + '.', explain: () => `<p>${m.why}</p>` }; }
  if (t === 'cost') {
    const [b, hands] = ed.COSTS[k], bet = pick(k === 'ch_sl' ? [0.5, 1, 2] : [5, 10, 20]), v = ed.hourly(ed.BETS[b].edge, bet, hands), x = ed.BETS[b], f = n => nf(n, n < 10 ? 2 : 0) + ' €';
    return { item, title: 'Le coût d’une heure', prompt: 'Combien perds-tu en moyenne en une heure ?', scene: `<div class="ticket"><b>${x.game}</b><span>${x.name}</span><dl class="facts"><div><dt>Mise par coup</dt><dd>${nf(bet, 2)} €</dd></div><div><dt>Coups par heure</dt><dd>${hands}</dd></div><div><dt>Avantage maison</dt><dd>${label(b)}</dd></div></dl></div>`,
      options: shuffle([v, v / 4, v * 3, v * 10]).map((n, i) => ({ id: String(n), label: f(n), key: String(i + 1) })), right: f(v), ok: a => a === String(v), cost: () => null, memo: 'Coût = mise × nombre de coups × avantage.', explain: () => `<p class="formula">${nf(bet, 2)} € × ${hands} × ${nf(x.edge, 2)} % = ${f(v)}</p><p>La vitesse du jeu compte autant que l’avantage de la maison. C’est une moyenne : sur une heure, le hasard peut t’emmener bien au-dessus ou bien en dessous.</p>` };
  }
  const me = ed.BETS[k], far = B.filter(b => { const e = ed.BETS[b].edge; return b !== k && Math.max(e, me.edge) / Math.min(e, me.edge) > 1.3; }), o = pick(far), two = shuffle([k, o]), best = me.edge < ed.BETS[o].edge ? k : o;
  return { item, title: `${me.name}`, prompt: 'Laquelle te coûte le moins cher sur la durée ?', scene: '', stack: true, options: two.map((b, i) => ({ id: b, label: `<b>${ed.BETS[b].name}</b><small>${ed.BETS[b].game}</small>`, key: String(i + 1) })), right: ed.BETS[best].name, ok: a => a === best, cost: () => null, memo: `${me.game}, ${me.name.toLowerCase()} : ${label(k)}.`, explain: () => `${compare(k, o)}<p>${me.why}</p>` };
}
export default {
  id: 'ed', name: 'Les maths de la maison', mark: '♣', short: 'Roulette, baccara, craps, machines : ce que coûte chaque mise.',
  edge: 'Aucune stratégie ne bat ces jeux. Mais certaines mises coûtent 30 fois moins que d’autres.',
  items: () => [...ids('bet', ['zero', 'dzero', 'partage', 'bjbasic', 'bjfeel', 'slots', 'bank', 'player', 'tie', 'insure', 'bj65', 'pass', 'seven', 'vp']), ...ids('myth', Object.keys(ed.MYTHS)), ...ids('cost', Object.keys(ed.COSTS))], ask,
  lessons: () => [
    { id: 'ed:edge', title: 'L’avantage de la maison', goal: 'Comprendre d’où vient l’argent du casino', n: 8, pool: [...ids('bet', ['zero', 'dzero', 'partage', 'bjbasic', 'bjfeel']), ...ids('myth', ['short', 'basic', 'result'])], slides: [
      ['Un zéro suffit', '<p>À la roulette, un numéro plein paie 35 fois la mise. Mais il y a 37 cases. Sur 37 tours à 1 €, tu dépenses 37 € et tu en récupères 36 en moyenne. Il manque 1 € : <b>2,70 %</b>.</p>'],
      ['Tous les jeux ne se valent pas', '<p>Ce pourcentage est le prix réel de ta mise. Il varie de moins de 0,5 % à plus de 16 % dans la même salle.</p>' + allBets()]] },
    { id: 'ed:myth', title: 'Les idées fausses', goal: 'Désamorcer les pièges du cerveau', n: 8, pool: ids('myth', Object.keys(ed.MYTHS)), slides: [
      ['Le hasard n’a pas de mémoire', '<p>Après huit rouges, notre cerveau attend le noir. La bille, elle, ne sait rien des tours précédents. C’est l’erreur du joueur, et beaucoup de « systèmes » reposent dessus.</p>'],
      ['La martingale', '<p>Doubler après chaque perte paraît imparable. Mais en partant de 10 €, huit pertes de suite exigent une neuvième mise de <b>2 560 €</b>. Le simulateur de cette page te montre ce que ça donne sur 200 tours.</p>']] },
    { id: 'ed:time', title: 'Le prix d’une soirée', goal: 'Estimer ce que coûte une heure', n: 8, pool: [...ids('cost', Object.keys(ed.COSTS)), ...ids('bet', ['slots', 'insure', 'tie', 'seven', 'bj65'])], slides: [
      ['Trois nombres à multiplier', '<p class="formula">coût = mise × coups par heure × avantage</p><p>Une machine à sous à 1 € par tour peut coûter plus cher qu’une table de blackjack à 10 €, simplement parce qu’on y joue 500 coups par heure.</p>']] },
  ],
  modes: [{ id: 'free', name: 'Quiz mélangé', desc: 'Duels, idées fausses et calculs.', n: 12 }],
  itemName: id => { const [, t, k] = id.split(':'); return t === 'bet' ? `${ed.BETS[k].game} : ${ed.BETS[k].name}` : t === 'myth' ? ed.MYTHS[k].q : `Coût horaire : ${ed.BETS[ed.COSTS[k][0]].game.toLowerCase()}`; },
};
