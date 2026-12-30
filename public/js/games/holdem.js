import * as he from '../engine/holdem.js';
import { card, rank13, nf, pick, signed } from '../util.js';

const show = (c, cls) => card(rank13(c.r), c.s, cls);
const fr = h => h.replace(/[TJQK]/g, c => ({ T: '10', J: 'V', Q: 'D', K: 'R' }[c])).replace(/s$/, ' assortis').replace(/o$/, ' dépareillés');
const POS = Object.keys(he.POSITIONS), FAM = Object.keys(he.FAMILIES), DR = Object.keys(he.DRAWS);
const pf = (ps, fs = FAM) => ps.flatMap(p => fs.map(f => `he:pf:${p}:${f}`)), outs = DR.map(d => 'he:outs:' + d), odds = DR.map(d => 'he:odds:' + d);

export const rangeGrid = (pos, mark) => `<div class="range" role="img" aria-label="${nf(he.rangePct(pos) * 100)} % des mains sont relancées">${he.ALL_HANDS.map(h => `<span class="${he.RANGES[pos].has(h) ? 'in' : ''} ${h === mark ? 'me' : ''}">${h.slice(0, 2)}</span>`).join('')}</div><p class="cap">Clair : on relance. Au-dessus de la diagonale, mains assorties. T = 10, J = valet, Q = dame, K = roi.</p>`;
function seats(pos) {
  const xy = { UTG: [27, 14], HJ: [73, 14], CO: [96, 50], BTN: [73, 86], SB: [27, 86], BB: [4, 50] };
  return `<div class="seats" aria-hidden="true">${Object.entries(xy).map(([p, [x, y]]) => `<span class="${p === pos ? 'on' : ''}" style="left:${x}%;top:${y}%">${p}</span>`).join('')}</div>`;
}
function askPreflop(item) {
  const [, , pos, fam] = item.split(':'), all = he.ALL_HANDS.filter(h => he.family(h) === fam), edge = all.filter(h => he.isBorder(h, pos));
  const h = pick(edge.length && Math.random() < 0.6 ? edge : all), open = he.RANGES[pos].has(h), s = pick([0, 1, 2, 3]), s2 = h[2] === 's' ? s : (s + pick([1, 2, 3])) % 4;
  const c = [{ r: he.RANKS.indexOf(h[0]), s }, { r: he.RANKS.indexOf(h[1]), s: s2 }], pct = nf(he.rangePct(pos) * 100);
  return {
    item, title: `${h.length === 2 ? 'Paire de ' + fr(h[0]) : fr(h)}, ${he.POSITIONS[pos].toLowerCase()}`, prompt: 'Tout le monde a passé avant toi. Tu relances ou tu passes ?',
    scene: `<div class="heScene">${seats(pos)}<div class="cards">${c.map(x => show(x)).join('')}</div><span class="tag">${pos} : ${he.POSITIONS[pos]}</span></div>`,
    options: [{ id: 'raise', label: 'Relancer', key: 'R', cls: 'chip mv-D' }, { id: 'fold', label: 'Passer', key: 'P', cls: 'chip mv-R' }],
    right: open ? 'Relancer' : 'Passer', ok: a => a === (open ? 'raise' : 'fold'), cost: () => null,
    memo: `${he.POSITIONS[pos]} : environ ${pct} % des mains.`,
    explain: () => `<p>${open ? `Assez forte pour ouvrir ici.` : `Trop faible ici.`} Il reste ${he.BEHIND[pos]} joueur${he.BEHIND[pos] > 1 ? 's' : ''} derrière toi : ${he.BEHIND[pos] >= 4 ? 'le risque que l’un d’eux ait mieux est élevé, donc on reste sélectif.' : he.BEHIND[pos] === 3 ? 'on commence à élargir.' : 'peu d’adversaires à faire passer, on ouvre large.'}</p>${edge.includes(h) ? '<p class="cost">C’est une main frontière : elle change de camp à un rang près. L’écart réel est faible.</p>' : ''}${rangeGrid(pos, h)}`,
  };
}
const board = (cards, note) => `<div class="heScene"><div class="row"><span class="who">Tableau</span><div class="cards">${cards.slice(2).map(c => show(c)).join('')}</div></div><div class="row"><span class="who">Toi</span><div class="cards">${cards.slice(0, 2).map(c => show(c)).join('')}</div></div>${note}</div>`;
function askOuts(item) {
  const key = item.split(':')[2], d = he.DRAWS[key], s = he.drawSpot(key), n = s.outs.length;
  return {
    item, kind: 'number', title: d.name, prompt: `Combien de cartes te permettent de ${d.goal} ?`, scene: board(s.cards, ''), right: String(n), ok: a => +a === n, cost: () => null, memo: `${d.name} : ${n} outs.`,
    explain: () => `<p>${d.tip}</p><div class="cards minis">${s.outs.map(c => show(c, 'mini')).join('')}</div><p class="cost">Multiplie par 2 pour une carte à venir (≈ ${n * 2} %), par 4 pour deux (≈ ${n * 4} %${n > 9 ? ', un peu surestimé au-delà de 9 outs' : ''}).</p>`,
  };
}
function askOdds(item) {
  const key = item.split(':')[2], d = he.DRAWS[key], s = he.oddsSpot(key), p = v => nf(v * 100, 1) + ' %';
  return {
    item, title: `${d.name} : ${s.bet} à payer`, prompt: `Tu es battu pour l’instant. Pour gagner, tu dois ${d.goal}. Tu suis ?`,
    scene: board(s.cards, `<p class="pot"><span>Pot <b>${s.pot}</b></span><span>Il mise tapis <b>${s.bet}</b></span><span>À venir <b>${s.two ? '2 cartes' : '1 carte'}</b></span></p>`),
    options: [{ id: 'call', label: 'Suivre', key: 'S', cls: 'chip mv-D' }, { id: 'fold', label: 'Passer', key: 'P', cls: 'chip mv-R' }],
    right: s.call ? 'Suivre' : 'Passer', ok: a => a === (s.call ? 'call' : 'fold'), cost: () => null, memo: 'Compare ta chance de toucher au prix demandé.',
    explain: () => `<dl class="facts"><div><dt>Ta chance (${s.outs} outs)</dt><dd>${p(s.p)}</dd></div><div><dt>Le prix : ${s.bet} / (${s.pot} + ${s.bet} + ${s.bet})</dt><dd>${p(s.need)}</dd></div><div><dt>Suivre rapporte en moyenne</dt><dd>${signed(s.ev, 1)}</dd></div></dl><p>${s.call ? 'Ta chance dépasse le prix : suivre est gagnant sur la durée, même si tu rates souvent.' : 'Le prix dépasse ta chance : passer coûte moins cher, même si tu toucherais parfois.'}</p>`,
  };
}
export default {
  id: 'he', name: 'Texas Hold’em', mark: '♥', short: 'Mains de départ, outs et cotes du pot.',
  edge: 'Le seul jeu ici où un bon joueur peut être gagnant : on affronte les autres, pas la maison.',
  items: () => [...pf(['UTG', 'BTN']), ...outs, ...pf(['CO']), ...odds, ...pf(['HJ', 'SB'])],
  ask: i => (i.startsWith('he:pf') ? askPreflop : i.startsWith('he:outs') ? askOuts : askOdds)(i),
  lessons: () => [
    { id: 'he:pos', title: 'La position avant les cartes', goal: 'Ouvrir serré, puis large', n: 12, pool: pf(['UTG', 'BTN']), slides: [
      ['Qui parle après toi ?', '<p>Une même main peut être bonne au bouton et mauvaise en premier. Plus il reste de joueurs derrière, plus l’un d’eux risque d’avoir mieux. Et parler en dernier après le flop est un avantage énorme.</p>'],
      ['Premier à parler : sélectif', rangeGrid('UTG')], ['Au bouton : presque une main sur deux', rangeGrid('BTN')],
      ['À prendre comme un point de départ', '<p>Ces grilles sont une version simplifiée, pour une table de 6 joueurs avec 100 blindes. Elles donnent un cadre solide. Les bons joueurs l’ajustent selon leurs adversaires.</p>']] },
    { id: 'he:mid', title: 'Entre les deux', goal: 'Hijack, cutoff et petite blinde', n: 14, pool: pf(['HJ', 'CO', 'SB']), slides: [
      ['Cutoff', rangeGrid('CO')], ['Petite blinde : relancer ou passer', '<p>Un seul adversaire, mais tu parleras en premier ensuite. On ouvre large, un peu moins qu’au bouton.</p>' + rangeGrid('SB')]] },
    { id: 'he:outs', title: 'Compter ses outs', goal: 'Reconnaître un tirage d’un coup d’œil', n: 10, pool: outs, slides: [
      ['Une out, c’est une carte qui te sauve', '<p>Compte les cartes restantes qui complètent ta main. Pour une couleur : 13 cartes, moins les 4 visibles, soit <b>9</b>. Quinte ouverte : <b>8</b>. Quinte à trou : <b>4</b>.</p>'],
      ['Ne compte pas deux fois', '<p>Avec un tirage couleur <b>et</b> quinte, certaines cartes font les deux. 9 + 8 − 2 = <b>15</b>.</p>'],
      ['La règle du 2 et du 4', '<p>Outs × 2 donne ta chance en % sur une carte. Outs × 4, sur deux cartes. 9 outs au flop : environ 36 %.</p>']] },
    { id: 'he:odds', title: 'Suivre ou passer ?', goal: 'Comparer sa chance au prix', n: 12, pool: odds, slides: [
      ['Le prix d’un call', '<p>Il y a 100 dans le pot, l’adversaire mise 50. Tu paies 50 pour un pot final de 200 : il te faut gagner au moins <b>25 %</b> du temps.</p><p class="formula">prix = mise ÷ (pot + mise + mise)</p>'],
      ['Des repères tout faits', '<table class="plain"><thead><tr><th>Il mise</th><th>Il te faut</th></tr></thead><tbody><tr><td>Un quart du pot</td><td>17 %</td></tr><tr><td>La moitié du pot</td><td>25 %</td></tr><tr><td>Tout le pot</td><td>33 %</td></tr><tr><td>Deux fois le pot</td><td>40 %</td></tr></tbody></table><p>Dans l’exercice, l’adversaire est toujours à tapis : pas de mise future à prendre en compte.</p>']] },
  ],
  modes: [{ id: 'free', name: 'Tout mélanger', desc: 'Départs, outs et cotes.', n: 15 }, { id: 'pf', name: 'Mains de départ', desc: 'Relancer ou passer, toutes positions.', n: 20, pool: () => pf(POS) }, { id: 'math', name: 'Outs et cotes', desc: 'Le calcul, vite et bien.', n: 12, pool: () => [...outs, ...odds] }],
  itemName: id => { const [, t, a, b] = id.split(':'); return t === 'pf' ? `${a} : ${he.FAMILIES[b].toLowerCase()}` : `${t === 'outs' ? 'Outs' : 'Cote'} : ${he.DRAWS[a].name.toLowerCase()}`; },
};
