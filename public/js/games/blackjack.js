import * as bj from '../engine/blackjack.js';
import { card, back, bjCard, nf, signed, pick, esc } from '../util.js';

export const MOVE_KEYS = { H: 'T', S: 'R', D: 'D', P: 'S', R: 'A' };
export const LETTER = { H: 'T', S: 'R', D: 'D', P: 'S', R: 'A' };
const cells = (k, vs, ups = bj.UPS) => vs.flatMap(v => ups.map(u => bj.cellId(k, v, u)));
export const upName = u => (u === 11 ? 'un As' : `un ${u}`);
export function handName(cards) {
  const { total, soft } = bj.handValue(cards);
  if (cards.length === 2 && cards[0] === cards[1]) return cards[0] === 11 ? 'Paire d’As' : `Paire de ${cards[0]}`;
  return soft ? `${total} souple` : `${total} dur`;
}
export const legend = () => `<ul class="legend">${Object.entries(bj.MOVES).map(([m, n]) => `<li><span class="mv mv-${m}">${LETTER[m]}</span>${n}</li>`).join('')}</ul>`;

/** Extrait de la table. cell(id, coup) peut personnaliser le rendu. */
export function strategyTable(k, vs, rules, cell) {
  cell ??= (id, mv) => `<td class="mv mv-${mv}">${LETTER[mv]}</td>`;
  return `<table class="strat"><thead><tr><th scope="col"><span class="sr">Ta main</span></th>${bj.UPS.map(u => `<th scope="col">${bj.upLabel(u)}</th>`).join('')}</tr></thead><tbody>${
    vs.map(v => `<tr><th scope="row">${bj.rowLabel(k, v)}</th>${bj.UPS.map(u => { const id = bj.cellId(k, v, u); return cell(id, bj.solveCell(id, rules)); }).join('')}</tr>`).join('')}</tbody></table>`;
}
/** Barres divergentes : ce que rapporte chaque coup pour 100 jetons misés. */
export function evBars(ev, best, mine) {
  const max = Math.max(0.5, ...Object.values(ev).map(Math.abs));
  return `<div class="ev"><p class="cap">Résultat moyen pour 100 jetons misés</p>${Object.entries(ev).sort((a, b) => (b[0] === best) - (a[0] === best) || b[1] - a[1]).map(([m, v]) => {
    const w = Math.abs(v) / max * 50;
    return `<div class="evrow ${m === best ? 'best' : ''}"><span>${bj.MOVES[m]}${m === mine && m !== best ? ' <em>ton choix</em>' : ''}</span><span class="track"><i class="${v < 0 ? 'neg' : 'pos'}" style="width:${w}%;${v < 0 ? 'right' : 'left'}:50%"></i></span><b>${signed(v * 100, 1)}</b></div>`;
  }).join('')}</div>`;
}
export const severity = c => (c < 0.02 ? 'Presque équivalent' : c < 0.1 ? 'Erreur modérée' : 'Erreur chère');

export function feltText(r) {
  const id = 'arc' + Math.random().toString(36).slice(2, 7);
  return `<svg class="arc" viewBox="0 0 600 92" aria-hidden="true"><path id="${id}" d="M30 14 Q300 118 570 14" fill="none"/><text><textPath href="#${id}" startOffset="50%" text-anchor="middle">LE CROUPIER ${r.h17 ? 'TIRE À 17 SOUPLE' : 'RESTE À 17'}${r.enhc ? ' · SANS CARTE CACHÉE' : ''}</textPath></text></svg>`;
}
export function scene(cards, up, rules) {
  const f = v => { const c = bjCard(v); return card(c.r, c.s); };
  return `<div class="bjscene"><div class="row"><span class="who">Croupier</span><div class="cards">${f(up)}${rules.enhc ? '<span class="card slot" aria-hidden="true"></span>' : back()}</div></div>${feltText(rules)}<div class="row"><span class="who">Toi</span><div class="cards">${cards.map(f).join('')}</div><span class="tag">${handName(cards)}</span></div></div>`;
}
export function ask(item, ctx) {
  const rules = ctx.rules;
  if (item.startsWith('bj:why:')) return askWhy(item, rules);
  const { k, v, up } = bj.parseCell(item), cards = bj.cardsFor(k, v), best = bj.advise(cards, up, rules), ev = bj.evs(cards, up, rules);
  return {
    item, prompt: 'Quel est le bon coup ?', scene: scene(cards, up, rules), title: `${handName(cards)} contre ${upName(up)}`,
    options: Object.entries(bj.MOVES).map(([id, label]) => ({ id, label, key: MOVE_KEYS[id], cls: 'chip mv-' + id, disabled: !(id in ev) })),
    right: bj.MOVES[best], ok: a => a === best, cost: a => (a ? Math.max(0, ev[best] - ev[a]) : null),
    memo: bj.memo1(cards, up, rules),
    explain: a => `<p>${bj.explain(cards, up, rules, best)}</p>${a && a !== best ? `<p class="cost"><b>${severity(ev[best] - ev[a])}</b> : ${bj.MOVES[a].toLowerCase()} coûte ici ${nf(Math.max(0, ev[best] - ev[a]) * 100, 1)} jetons de plus pour 100 misés.</p>` : ''}${evBars(ev, best, a)}`,
  };
}
function askWhy(item, rules) {
  const cat = item.split(':')[2], pool = bj.allCells().filter(id => { const { k, v, up } = bj.parseCell(id); return bj.reasonOf(bj.cardsFor(k, v, () => 0), up, rules) === cat; });
  const { k, v, up } = bj.parseCell(pick(pool)), cards = bj.cardsFor(k, v), best = bj.advise(cards, up, rules);
  return {
    item, prompt: `Ici, il faut ${bj.MOVES[best].toLowerCase()}. Pour quelle raison ?`, scene: scene(cards, up, rules), title: `${handName(cards)} contre ${upName(up)}`, stack: true,
    options: Object.entries(bj.REASONS).map(([id, label], i) => ({ id, label, key: String(i + 1) })),
    right: bj.REASONS[cat], ok: a => a === cat, cost: () => null, memo: bj.memo1(cards, up, rules), explain: () => `<p>${bj.explain(cards, up, rules, best)}</p>`,
  };
}
const bustChart = r => `<figure class="bars"><figcaption>Probabilité que le croupier saute, selon sa carte visible</figcaption>${bj.UPS.map(u => { const b = bj.dealerDist(u, r).bust; return `<div class="${u <= 6 ? 'hot' : ''}"><b>${nf(b * 100)}</b><i style="height:${b * 260}px"></i><span>${bj.upLabel(u)}</span></div>`; }).join('')}</figure>`;
const T = (k, vs, r) => strategyTable(k, vs, r) + legend();

function lessons({ rules: r }) {
  const L = [
    { id: 'bj:dealer', title: 'Tout part du croupier', goal: 'Savoir quand rester sur 13 à 17', n: 12, pool: cells('h', [13, 14, 15, 16, 17]).filter(i => r.surr ? bj.solveCell(i, r) !== 'R' : true), slides: [
      ['Regarde sa carte avant la tienne', `<p>Le croupier n’a pas le choix : il doit tirer jusqu’à 17. S’il montre une petite carte, il devra souvent tirer plusieurs fois, et il risque de dépasser 21.</p>${bustChart(r)}`],
      ['Deux mondes : 2 à 6, et 7 à As', '<p><b>De 2 à 6, il est faible.</b> Il saute environ 4 fois sur 10. Tu le laisses se débrouiller.</p><p><b>De 7 à As, il est fort.</b> Suppose qu’il finira avec une bonne main : il faut améliorer la tienne.</p>'],
      ['La règle pour 13 à 16', `<p>Contre 2 à 6, <b>reste</b>. Contre 7 et plus, <b>tire</b>. À partir de 17, reste toujours.</p>${T('h', [13, 14, 15, 16, 17], r)}`]] },
    { id: 'bj:twelve', title: 'Le piège du 12', goal: 'Retenir l’exception 4-5-6', n: 10, pool: cells('h', [12]), slides: [
      ['12 n’est pas 13', `<p>Avec 12, seul un 10 te fait sauter : ${nf(bj.bustChance(12) * 100)} % de risque, contre ${nf(bj.bustChance(16) * 100)} % avec 16. Tu peux donc te permettre de tirer plus souvent.</p>`],
      ['On ne reste que contre 4, 5 et 6', `<p>Contre 2 et 3, l’écart est mince, mais tirer coûte un peu moins cher. C’est l’une des erreurs les plus courantes à une vraie table.</p>${T('h', [12, 13], r)}`]] },
    { id: 'bj:double', title: 'Doubler : attaquer au bon moment', goal: 'Jouer 8, 9, 10 et 11', n: 12, pool: cells('h', [9, 10, 11, 8]), slides: [
      ['Miser plus quand tu es favori', '<p>Doubler, c’est poser une seconde mise et recevoir <b>une seule carte</b>. Presque une carte sur trois vaut 10 : partir de 10 ou 11 te mène donc souvent à 20 ou 21.</p>'],
      ['Plus ta base est basse, plus il faut un croupier faible', `<p>11 se double presque toujours, 10 contre 2 à 9, 9 seulement contre 3 à 6. À 8, on tire.</p>${T('h', [8, 9, 10, 11], r)}`]] },
    r.surr && { id: 'bj:surrender', title: 'Abandonner sans honte', goal: 'Reconnaître les mains à moitié perdues', n: 10, pool: cells('h', [15, 16, 17], [7, 8, 9, 10, 11]), slides: [
      ['Perdre la moitié pour ne pas tout perdre', '<p>Abandonner rend la moitié de la mise. C’est rentable dès que tu perds <b>plus de trois fois sur quatre</b>. Ça n’arrive que dans une poignée de cas.</p>'],
      ['Les cas à connaître', `<p>16 contre 9, 10 et As. 15 contre 10${r.h17 ? ', et contre As puisque le croupier tire à 17 souple. 17 contre As aussi' : ''}. Partout ailleurs, on joue.</p>${T('h', [15, 16, 17], r)}`]] },
    { id: 'bj:softlow', title: 'Mains souples : l’As protège', goal: 'Jouer A,2 à A,6', n: 12, pool: cells('s', [13, 14, 15, 16, 17]), slides: [
      ['Impossible de sauter', '<p>Une main est <b>souple</b> quand l’As compte 11. Si la carte suivante est trop forte, il redescend à 1. Tirer ne peut donc pas te faire sauter.</p><p>Conséquence : on ne reste <b>jamais</b> sur un 17 souple (A,6).</p>'],
      ['Doubler dans une fenêtre qui s’élargit', `<p>La fenêtre finit toujours à 6. Elle commence à 5 pour A,2 et A,3, à 4 pour A,4 et A,5, à 3 pour A,6. Une ligne de moins toutes les deux mains.</p>${T('s', [13, 14, 15, 16, 17], r)}`]] },
    { id: 'bj:softhigh', title: 'A,7 : la main la plus mal jouée', goal: 'Les trois visages du 18 souple', n: 12, pool: [...cells('s', [18]), ...cells('s', [19, 20], [2, 5, 6, 10])], slides: [
      ['18 n’est pas une main gagnante', '<p>18 paraît confortable, et beaucoup de joueurs restent dessus par réflexe. Contre 9, 10 ou As, le croupier fait mieux trop souvent. Et comme ta main est souple, tenter mieux ne te fait pas sauter.</p>'],
      ['Trois comportements', `<p><b>Double</b> contre les faibles (${r.h17 ? '2' : '3'} à 6). <b>Reste</b> contre ${r.h17 ? '7 et 8' : '2, 7 et 8'}. <b>Tire</b> contre 9, 10 et As. Au-dessus, on ne touche à rien${r.h17 ? ', sauf A,8 contre 6 qui se double' : ''}.</p>${T('s', [18, 19, 20], r)}`]] },
    { id: 'bj:pairs1', title: 'Paires : toujours ou jamais', goal: 'As, 8, 10 et 5 sans réfléchir', n: 10, pool: cells('p', [11, 8, 10, 5]), slides: [
      ['Toujours séparer les As et les 8', '<p>Deux As font 12 : médiocre. Séparés, ils font deux départs à 11. Deux 8 font 16 : la pire main. Séparés, deux départs corrects.</p>'],
      ['Ne jamais séparer les 10 et les 5', `<p>Deux 10 font 20, on n’y touche pas. Deux 5 font 10, une belle main à doubler.</p>${r.enhc ? '<p>Une réserve avec tes règles : sans carte cachée, on ne sépare rien contre 10 ou As, sauf les As contre 10.</p>' : ''}${T('p', [5, 8, 10, 11], r)}`]] },
    { id: 'bj:pairs2', title: 'Paires : profiter d’un croupier faible', goal: '2, 3, 4, 6, 7 et 9', n: 14, pool: cells('p', [2, 3, 7, 6, 4, 9]), slides: [
      ['Jusqu’à quelle carte ?', '<p><b>2, 3 et 7</b> : on sépare jusqu’au 7. <b>6</b> : jusqu’au 6. <b>4</b> : seulement contre 5 et 6.</p>'],
      ['Le cas des 9', `<p>On sépare de 2 à 9, <b>sauf contre 7</b> : le croupier finit souvent à 17, et ton 18 est déjà devant.</p>${T('p', [2, 3, 4, 6, 7, 9], r)}`]] },
    r.enhc && { id: 'bj:enhc', title: 'Sans carte cachée', goal: 'L’ajustement des tables françaises', n: 10, pool: [...cells('h', [10, 11], [9, 10, 11]), ...cells('p', [8, 11], [9, 10, 11])], slides: [
      ['Le blackjack peut arriver après', '<p>Dans la plupart des casinos français, le croupier ne prend sa deuxième carte <b>qu’après ton tour</b>. S’il montre 10 ou As, il peut encore faire blackjack et rafler tes doubles et tes séparations.</p>'],
      ['Donc : pas de jeton en plus contre 10 et As', `<p>On ne double plus 11 contre 10, et on ne sépare plus les 8 contre 10 ou As. Une exception : les As contre 10.</p>${T('h', [10, 11], r)}`]] },
    { id: 'bj:exam', title: 'L’examen', goal: '30 mains, 90 % pour valider', n: 30, pass: 90, pool: bj.allCells(), slides: [['Trente mains, toutes catégories', '<p>Aucune nouveauté ici, juste toute la table dans le désordre, comme à une vraie table. Il faut 27 bonnes réponses du premier coup.</p>']] },
  ];
  return L.filter(Boolean);
}
export default {
  id: 'bj', name: 'Blackjack', mark: '♠', short: 'La table de stratégie de base, case par case.',
  edge: 'Bien joué, la maison garde environ 0,5 %.',
  items: () => { const order = ['h:13', 'h:14', 'h:15', 'h:16', 'h:17', 'h:12', 'h:9', 'h:10', 'h:11', 'h:8', 's:13', 's:14', 's:15', 's:16', 's:17', 's:18', 's:19', 's:20', 'p:11', 'p:8', 'p:10', 'p:5', 'p:2', 'p:3', 'p:7', 'p:6', 'p:4', 'p:9']; return order.flatMap(o => { const [k, v] = o.split(':'); return cells(k, [+v]); }); },
  ask, lessons,
  modes: [
    { id: 'free', name: 'Entraînement libre', desc: 'Toute la table, dosée selon tes erreurs.', n: 20 },
    { id: 'hard', name: 'Mains dures', desc: 'De 8 à 17, sans As.', n: 15, pool: () => cells('h', bj.ROWS.h) },
    { id: 'soft', name: 'Mains souples', desc: 'Tout ce qui contient un As.', n: 15, pool: () => cells('s', bj.ROWS.s) },
    { id: 'pairs', name: 'Paires', desc: 'Séparer ou pas ?', n: 15, pool: () => cells('p', bj.ROWS.p) },
    { id: 'why', name: 'Pourquoi ?', desc: 'On te donne le coup, tu donnes la raison.', n: 12, pool: ({ rules }) => Object.keys(bj.REASONS).filter(c => c !== 'cut' || rules.surr).map(c => 'bj:why:' + c) },
    { id: 'chrono', name: 'Chrono', desc: '4 secondes par main, pour l’automatisme.', n: 20, timer: 4 },
  ],
  itemName: id => (id.startsWith('bj:why:') ? `Raison : ${bj.REASONS[id.split(':')[2]]}` : (({ k, v, up }) => `${bj.rowLabel(k, v)} contre ${bj.upLabel(up)}`)(bj.parseCell(id))),
};
export { bj };
