// Le Tricheur, côté écran : annonce du rôle, moment de triche, cagnotte, votes et révélation.
// Pendant la distribution, tous voient la même scène assombrie : seul son contenu dit qui triche.
import { $, $$, back, card, esc, nf, plural, signed, sound, celebrate } from '../util.js';
import { ART, MASK, SHIELD } from './tricheur-art.js';
import { CHEATS, FAIL_BONUS, HANDS, QUOTA } from '../engine/tricheur.js';

const SUITS = ['pique', 'cœur', 'carreau', 'trèfle'], LONG = { 1: 'as', 11: 'valet', 12: 'dame', 13: 'roi' };
const said = c => `${LONG[c.r] || c.r} de ${SUITS[c.s]}`;
const ENDS = {
  caught: o => ['Tricheur démasqué !', `${esc(o.name)} trichait. ${o.winners.length > 1 ? `${o.winners.map(esc).join(', ')} se partagent la cagnotte : ${nf(o.share)} jetons chacun.` : `${esc(o.winners[0] || '')} empoche la cagnotte : ${nf(o.share)} jetons.`}`],
  escaped: o => ['Le tricheur s’en sort', `C’était ${esc(o.name)}, qui repart avec la cagnotte : ${nf(o.share)} jetons.`],
  timid: (o, u) => ['La table gagne', `${esc(o.name)} n’a pas été démasqué, mais n’a dépensé que ${plural(o.spent * u, 'jeton')} en malus. Il en fallait ${nf(QUOTA * u)}.`],
  fled: o => ['Le tricheur a filé', `${esc(o.name)} a quitté la table. La partie s’arrête là.`],
  few: o => ['Plus assez de joueurs', `Il faut au moins 3 humains pour enquêter. Le tricheur était ${esc(o.name)}.`],
};

export function tricheur({ state, say, avatar, who, host, admin, redraw }) {
  let feted = false, shown = '', pick = '', seen = '', ready = false; const sus = new Set();
  const nameOf = id => (id === state().you ? 'Toi' : esc(who(id)?.name ?? 'Parti'));

  const chip = n => `<span class="coin" aria-hidden="true"></span><b>${nf(n, 1)}</b>`;
  const dots = n => `<span class="dots6" role="img" aria-label="${Math.min(n, QUOTA)} cases remplies sur ${QUOTA}">${Array.from({ length: QUOTA }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
  const safe = C => `<div class="safe"><small>Caisse noire</small><span>${chip(C.box)}</span>${dots(C.spent)}<small>${C.spent >= QUOTA ? 'Objectif atteint : reste caché !' : `Encore ${plural((QUOTA - C.spent) * state().settings.min, 'jeton')} à dépenser en malus`}</small></div>`;

  /** Bandeau : main et cagnotte, identiques pour tous ; la caisse noire n'apparaît que chez le tricheur. */
  function strip() {
    const T = state().table, full = Math.min(1, T.pot / T.goal);
    return `<div class="topline"><span class="handno">Main <b>${T.no || 1}</b>/${T.of}</span><div class="bigpot ${full > 0.75 && !T.voted ? 'hot' : ''}"><small>Cagnotte</small><span>${chip(T.pot)}</span><span class="potbar"><i style="width:${(full * 100).toFixed(1)}%"></i></span><small>${T.voted ? `Vote final après la main ${T.of}` : `Vote à ${nf(T.goal)}`}</small></div>${T.cheat ? safe(T.cheat) : ''}</div>`;
  }
  // ---------- Rôle ----------
  function role(stage) {
    const S = state(), bad = S.table.role === 'tricheur', mine = S.players.filter(p => (bad ? p.id === S.you : true));
    stage.innerHTML = `<div class="rolescreen ${bad ? 'bad' : 'good'}" role="alert"><p class="hideit">Cache ton écran…</p><div class="reveal"><div class="figure">${bad ? MASK : SHIELD}</div><h2>${bad ? 'Tricheur' : 'Honnête'}</h2><p>${bad ? `Dépense ${plural(QUOTA * S.settings.min, 'jeton')} en malus sans te faire prendre.` : 'Un tricheur se cache parmi vous. Trouvez-le.'}</p><div class="crew">${mine.map(p => avatar(p.name, p.bot)).join('')}</div></div></div>`;
    sound(bad ? 'allin' : 'turn', 2300);
  }
  // ---------- Moment de triche ----------
  const VALUES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  function power(k, C, u) {
    const c = CHEATS[k], used = C.deal.used.includes(k), poor = C.box < c.price * u;
    return `<button class="power ${c.aim ? 'aim' : ''} ${used ? 'used' : poor ? 'poor' : ''} ${pick === k ? 'sel' : ''}" data-power="${k}" data-f="pw${k}" ${used || poor ? 'disabled' : ''}><span class="cost">${chip(c.price * u)}</span>${ART[k]}<b>${c.name}</b><small>${used ? 'Fait !' : poor ? 'Trop cher' : c.text}</small></button>`;
  }
  function scene(timer) {
    const S = state(), T = S.table, C = T.cheat, u = S.settings.min, my = T.seats.find(s => s.id === S.you), key = `${T.no}`, fresh = seen !== key;
    if (fresh) { seen = key; pick = ''; ready = false; }
    if (pick && C?.deal?.used.includes(pick)) pick = '';
    const still = fresh ? '' : 'still', big = c => (c ? card(c.r, c.s, still) : back(still)), own = my && [C?.deal ? C.deal.own : null, my.hands[0].cards[1]];
    const duel = `<div class="duel">${own ? `<div><small>Toi</small><div class="cards">${own.map(big).join('')}</div></div><span class="vs">contre</span>` : ''}<div><small>Croupier</small><div class="cards">${big(T.dealer[0])}${big(C?.hole)}</div></div></div>`;
    let act;
    if (C?.deal && pick === 'echange') act = `<h2>Quelle carte voles-tu ?</h2><div class="loot">${C.deal.foes.map(f => `<button data-swap="${f.id}" data-f="sw${f.id}">${card(f.card.r, f.card.s, 'still')}<span>${nameOf(f.id)}</span></button>`).join('')}</div><button class="btn ghost small" data-back data-f="back">Retour</button>`;
    else if (C?.deal && CHEATS[pick]?.aim) act = `<h2>${CHEATS[pick].ask}</h2><div class="loot">${T.seats.filter(s => s.id !== S.you).map(s => `<button data-victim="${s.id}" data-f="vi${s.id}">${card(s.hands[0].cards[1].r, s.hands[0].cards[1].s, 'still')}<span class="mark1">${avatar(s.name, who(s.id)?.bot)}${esc(s.name)}</span></button>`).join('')}</div><button class="btn ghost small" data-back data-f="back">Retour</button>`;
    else if (C?.deal && pick === 'manche') act = `<h2>Quelle carte veux-tu tirer ?</h2><div class="loot vals">${VALUES.map(v => `<button data-sleeve="${v}" data-f="sl${v}" aria-label="${v === 11 ? 'As' : v}">${card(v === 11 ? 1 : v, 0, 'still')}</button>`).join('')}</div><button class="btn ghost small" data-back data-f="back">Retour</button>`;
    else if (C?.deal) act = `<div class="powers ${still}">${C.deal.offer.map(k => power(k, C, u)).join('')}</div>${C.sleeve ? `<p class="kept">Ta prochaine carte : ${card(C.sleeve.r, C.sleeve.s, 'mini still')}</p>` : ''}`;
    else act = `<h2>Qui soupçonnes-tu ?</h2><div class="foes">${S.players.filter(p => p.id !== S.you && !p.bot && !p.cleared).map(p => `<button data-sus="${p.id}" data-f="su${p.id}" aria-pressed="${sus.has(p.id)}">${avatar(p.name)}<span>${esc(p.name)}</span></button>`).join('')}</div>`;
    return `<div class="over ${C ? 'bad' : ''}">${duel}${act}<button class="btn big" data-ready data-f="ready" ${ready ? 'disabled' : ''}>${ready ? 'On attend les autres' : C?.deal ? 'J’ai fini' : 'Prêt'}</button>${timer}</div>`;
  }
  /** À son tour, ce que le tricheur sait en plus. */
  function hud() {
    const C = state().table.cheat; if (!C || state().phase !== 'play') return '';
    const one = (l, c) => (c ? `<span>${l}${card(c.r, c.s, 'mini still')}</span>` : ''), all = one(C.sleeve ? 'Dans ta manche' : 'Prochaine carte', C.sleeve || C.next) + one('Croupier', C.hole);
    return all && `<div class="hud">${all}</div>`;
  }
  function bind(stage) {
    const on = (s, f) => $$(s, stage).forEach(b => (b.onclick = () => f(b)));
    on('[data-sus]', b => { const id = b.dataset.sus; if (!sus.delete(id)) sus.add(id); b.setAttribute('aria-pressed', sus.has(id)); sound('chip'); });
    on('[data-power]', b => { const k = b.dataset.power; if (k === 'echange' || k === 'manche' || CHEATS[k].aim) { pick = k; sound('card'); redraw(); } else { sound('flip'); say('cheat', { do: k }); } });
    on('[data-victim]', b => { sound('bad'); say('cheat', { do: pick, id: b.dataset.victim }); });
    on('[data-back]', () => { pick = ''; redraw(); });
    on('[data-swap]', b => { sound('flip'); say('cheat', { do: 'echange', id: b.dataset.swap }); }); on('[data-sleeve]', b => { sound('flip'); say('cheat', { do: 'manche', value: +b.dataset.sleeve }); });
    on('[data-ready]', () => { ready = true; say('ready'); });
    if (state().phase === 'deal' && shown !== 'deal') { shown = 'deal'; $('.topline', stage)?.scrollIntoView({ block: 'start' }); }
  }

  // ---------- Vote ----------
  function vote(stage, timer) {
    const S = state(), V = S.table.vote, pickd = V.mine, btn = (id, label, extra = '') => `<button data-vote="${id}" data-f="v${id}" aria-pressed="${pickd === id}">${label}${extra}</button>`;
    stage.innerHTML = `<div class="rail"><div class="felt lobby votebox"><h2 class="ask">${V.last ? 'Dernier vote : qui trichait ?' : 'La cagnotte est pleine : qui triche ?'}</h2><p class="note">Vote secret. Il faut ${V.need} voix pour accuser. ${V.last ? 'Si le tricheur passe, il peut gagner la partie.' : `Accuser un innocent offre ${FAIL_BONUS} mises au tricheur.`}</p>
      <div class="ballots">${V.who.map(id => btn(id, `${avatar(who(id)?.name ?? '?')}<b>${nameOf(id)}</b>`, sus.has(id) ? '<small>tu le soupçonnes</small>' : '')).join('')}${btn('none', '<b>Personne</b>')}</div><p class="hush slim">${pickd ? 'Vote enregistré. Tu peux encore changer.' : 'Débattez, puis votez.'}</p>${timer}</div></div>`;
    $$('[data-vote]', stage).forEach(b => (b.onclick = () => { sound('chip'); say('ballot', { id: b.dataset.vote }); }));
  }
  function verdict(stage) {
    const v = state().table.verdict;
    const [t, p] = !v.id ? ['Personne n’est accusé', v.last ? 'La table n’a pas su se mettre d’accord.' : 'Pas de majorité. Prochain vote après la dernière main.'] : v.right ? [`${esc(v.name)} trichait !`, 'La table a vu juste.'] : [`${esc(v.name)} est innocent`, v.last ? 'Le tricheur court toujours…' : `Le tricheur empoche ${FAIL_BONUS} mises. Le jeu reprend.`];
    stage.innerHTML = `<div class="rail"><div class="felt lobby votebox"><h2 class="ask ${v.right ? 'up' : v.id ? 'down' : ''}" aria-live="polite">${t}</h2><p>${p}</p></div></div>`;
  }
  function final(stage) {
    const S = state(), o = S.table.over, u = S.settings.min, [title, sub] = ENDS[o.how](o, u);
    const line = e => { const mine = e.victim === S.you, foe = mine ? 'toi' : esc(e.victimName ?? ''), res = e.net === undefined ? 'main interrompue' : e.net > 0 ? `<b class="up">${signed(e.net, 1)}</b>` : e.net < 0 ? `<b class="down">${signed(e.net, 1)}</b>` : 'égalité';
      const what = e.do === 'echange' ? `${said(e.card)} pris à ${mine ? 'toi' : esc(e.victimName)}, contre ${said(e.gave)}` : { manche: () => `${said(e.card)} dans la manche`, oeil: () => 'prochaine carte vue d’avance', espion: () => `${said(e.card)} vu chez le croupier`, defausse: () => `${said(e.gave)} jeté, ${said(e.card)} pioché`, croupier: () => `${said(e.card)} glissé au croupier à la place de ${said(e.gave)}`,
        poisse: () => `${said(e.card)} refilé à ${foe}, à la place de ${said(e.gave)}`, banane: () => (e.card ? `${said(e.card)} glissé sous le pied de ${foe}` : `posée devant ${foe}, qui n’a pas tiré`), preuve: () => `doublon du ${said(e.card)} caché chez ${foe}` }[e.do]();
      return `<li class="${mine ? 'robbed' : ''}"><div><b>Main ${e.hand} : ${CHEATS[e.do].name.toLowerCase()}</b><p>${what}${mine ? '. C’était toi la cible !' : ''}</p></div><span>${res}</span></li>`; };
    stage.innerHTML = `<div class="result"><h2 class="ask">${title}</h2><p class="hush slim">${sub}</p>
      <h3>Les triches de la partie</h3>${o.log.length ? `<ul class="recall errs film">${o.log.map(line).join('')}</ul>` : '<p class="note">Aucune. Le tricheur n’a rien osé.</p>'}
      <p class="note">${plural(o.hands, 'main jouée', 'mains jouées')} sur ${HANDS}, ${plural(o.spent * u, 'jeton dépensé', 'jetons dépensés')} en malus. Ton bilan complet t’attend en quittant la table.</p>
      ${host() ? '<div class="actions"><button class="btn" data-f="again">Rejouer</button></div>' : '<p class="hush">L’administrateur peut relancer une partie.</p>'}</div>`;
    if (!feted) { feted = true; const me = who(S.you)?.name; if (o.winners.includes(me) || (o.how === 'timid' && o.cheat !== S.you)) celebrate(); }
    $('[data-f=again]', stage)?.addEventListener('click', () => admin('start'));
  }
  return { strip, scene, hud, bind,
    /** Écrans qui remplacent la table. Renvoie false si la table doit s'afficher. */
    screen(stage, timer) {
      const S = state(); if (S.phase === 'role' && feted) { feted = false; sus.clear(); }
      if (S.phase !== 'deal' && shown !== S.phase) { shown = S.phase; if (['vote', 'final'].includes(shown)) scrollTo({ top: 0 }); }
      if (S.phase === 'role') { if (!$('.rolescreen', stage)) role(stage); return true; }
      if (S.phase === 'vote') vote(stage, timer); else if (S.phase === 'verdict') verdict(stage); else if (S.phase === 'final') final(stage); else return false; return true;
    } };
}
