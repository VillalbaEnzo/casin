import { $, $$, esc, nf, signed, plural, sound, toast, celebrate } from '../util.js';
import { store, Session } from '../store.js';
import { bj, feltText, evBars, LETTER } from '../games/blackjack.js';
import { TABLES, EMOTES, LEVELS } from '../engine/tables.js';
import { net, seats } from '../net.js';
import { bilans } from '../bilans.js';
import { dealing } from '../dealing.js';
import { CHIPS, banner, center, coins, floatText, flyChips, rain, shake, sparks, split } from '../fx.js';
import { canStart } from '../engine/tricheur.js';
import { tricheur } from './tricheur.js';
import { ardoise } from './ardoise.js';
import { bindLevel, copy, fields, levelPick, readFields, rulesText } from './tables.js';

const LAST = { fold: 'Passe', check: 'Parole', call: 'Suit', raise: 'Relance' };
const hue = s => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7);
const avatar = (name, bot) => `<span class="av ${bot ? 'bot l' + bot : ''}" style="--h:${hue(name)}" aria-hidden="true">${esc([...name][0].toUpperCase())}</span>`;
const pile = n => (n > 0 ? `<span class="pile" aria-hidden="true">${split(n, 6).map((d, i) => `<i class="disc" style="--c:${CHIPS[d]};--i:${i}"></i>`).join('')}</span>` : '');

/** Une table multijoueur, du salon d'attente à la fin. Le serveur envoie l'état, cette vue l'affiche. */
export function room(root, code) {
  if (!seats.get(code)) { location.replace('#/rejoindre/' + code); return; }
  let S = null, bet = null, raise = null, raiseKey = '', quizKey = '', ses = null, stopFlash = null, dead = false, last = bilans.get(code), out = false, level = 2, ticks = [];
  const D = dealing();
  const me = () => S.players.find(p => p.id === S.you), host = () => S.you === S.host, who = id => S.players.find(p => p.id === id);
  const say = (t, d) => net.call(t, d).catch(e => toast(esc(e.message)));
  const admin = (what, d) => say('admin', { do: what, ...d });
  root.innerHTML = `<section class="room"><div class="bar roombar"></div><p class="lost" role="status" hidden>Connexion perdue. On te remet à ta place…</p><div class="stagewrap"><div class="stagebox"><p class="hush">On t’installe…</p></div><div class="paused" role="status" hidden></div></div><div class="emotes" role="group" aria-label="Réactions">${EMOTES.map((e, i) => `<button data-e="${i}" aria-label="Réagir ${e}">${e}</button>`).join('')}</div><div class="people"></div><dialog class="dlg"></dialog></section>`;
  const bar = $('.roombar', root), stage = $('.stagebox', root), people = $('.people', root), dlg = $('.dlg', root);
  $$('[data-e]', root).forEach(b => (b.onclick = () => say('emote', { e: +b.dataset.e })));
  const seatEl = id => $(`[data-seat="${id}"]`, stage) || $(`[data-who="${id}"]`, people), spot = (id, cls) => { const e = seatEl(id); return e && center($(cls, e) || e); };

  const TR = tricheur({ state: () => S, say, avatar, who, host, admin, redraw: () => { const t = performance.now(); if (!S.paused) S.left = Math.max(0, S.left - (t - S.at)); S.at = t; draw(S); } });
  const AR = ardoise({ state: () => S, say, avatar, who }), slate = () => S.game === 'ardoise';
  const sealed = () => S.game === 'triche' && !['lobby', 'final'].includes(S.phase); // réglages et jetons figés pendant une partie du Tricheur

  // ---------- Réseau ----------
  net.on = m => {
    if (dead) return;
    if (m.t === 'state') { const prev = S; S = m.room; S.at = performance.now(); $('.lost', root).hidden = true; draw(prev); if (!prev) document.title = `Table ${S.code} | Casin`; }
    else if (m.t === 'notice') { toast(esc(m.text), 3200); if (/mélangé/.test(m.text)) sound('shuffle'); }
    else if (m.t === 'emote') { const at = spot(m.id, '.av'); if (at) { floatText(at.x, at.y - 20, EMOTES[m.e], 'emote'); sound('pop'); } }
    else if (m.t === 'offline') $('.lost', root).hidden = false;
    else if (m.t === 'attempt') learn(m.a);
    else if (m.t === 'report') bilans.save(code, last = m.r);
    else if (m.t === 'left') leaveTable(m.r);
    else if (m.t === 'kicked') { seats.drop(code); if (bilans.worth(m.r)) return leaveTable(m.r, 'L’administrateur t’a retiré de la table.'); bye('Tu as été retiré de la table', 'L’administrateur a libéré ta place.'); }
    else if (m.t === 'replaced') bye('Table ouverte ailleurs', 'Ta place est maintenant utilisée dans un autre onglet.');
    else if (m.t === 'lost') bilans.worth(last) ? leaveTable(last, 'La table a fermé. Voici où tu en étais.') : bye('Cette table est fermée', m.text);
  };
  net.code = code; net.resume().catch(() => {});
  /** Sortie de table, quelle qu'en soit la raison : place rendue, puis bilan. */
  function leaveTable(r, why) {
    if (out) return; out = dead = true; seats.drop(code); if (dlg.open) dlg.close();
    if (S?.phase === 'lobby' && !bilans.worth(r)) { location.hash = S.side === 'jeux' ? '#/jeux' : '#/entrainement'; return; }
    if (r) bilans.save(code, why ? { ...r, why } : r); location.hash = r ? '#/bilan/' + code : '#/jeux';
  }
  const leaveNow = () => net.call('leave').then(d => leaveTable(d.report), () => leaveTable(last));
  function standUp() {
    if (S.stand) return say('stand', { on: false });
    popup(`<h2>Te lever de la table ?</h2><p>${S.staked ? `Une main est en cours. Si tu pars maintenant, tu perds ${slate() ? 'cette main' : `les ${nf(S.staked, 2)} jetons engagés`}.` : 'Ta place sera libérée, et tu verras ton bilan.'}</p>${S.staked ? '<div class="actions"><button type="button" class="btn ghost danger" data-now>Partir maintenant</button></div>' : ''}`, () => (S.staked ? say('stand', { on: true }) : leaveNow()), S.staked ? 'Finir la main d’abord' : 'Me lever');
    const now = $('[data-now]', dlg); if (now) now.onclick = () => { dlg.close(); leaveNow(); };
  }
  function bye(title, text) { out = dead = true; hush(); net.close(); root.innerHTML = `<section class="joinbox"><h1>${title}</h1><p class="note">${esc(text)}</p><div class="actions"><a class="btn" href="#/rejoindre">Rejoindre une table</a><a class="btn ghost" href="#/">Accueil</a></div></section>`; }
  /** Les réponses d'un entraînement à plusieurs comptent aussi pour la progression personnelle. */
  function learn(a) { if (!store.user) return; ses ??= new Session(S?.game === 'quiz' ? 'mix' : 'bj', 'multi', `À plusieurs : ${TABLES[S?.game || 'quiz'].name.toLowerCase()}`); ses.attempt({ ...a, answer: String(a.answer) }).catch(() => {}); }

  // ---------- Cadre commun ----------
  const timer = () => (S.left > 0 ? `<div class="timer run" style="--l:${S.left}ms;--f:${Math.min(1, S.left / S.total)}"><i></i></div>` : '');
  const hush = () => { ticks.forEach(clearTimeout); ticks = []; };
  const mine = R => !!(R?.table?.can || R?.table?.opts);
  function draw(prev) {
    const live = !['lobby', 'final'].includes(S.phase);
    bar.innerHTML = `<button class="btn ghost small" data-leave>${S.stand ? 'Rester finalement' : live ? 'Se lever' : 'Quitter'}</button><h1 class="roomcode"><small>${TABLES[S.game].name}, code</small> ${S.code}</h1><button class="btn ghost small more" data-more-tools aria-expanded="${bar.classList.contains('open')}">Options</button><button class="btn ghost small" data-copy>Copier le lien</button>${S.phase === 'lobby' || S.game === 'quiz' ? '' : `<button class="btn ghost small" data-away aria-pressed="${me().away}">${me().away ? 'Revenir jouer' : 'Faire une pause'}</button>`}
      ${host() ? `<span class="hosttools">${live && !sealed() && S.players.length < S.settings.max ? '<button class="btn ghost small" data-bots>Ajouter des bots</button>' : ''}${sealed() ? '' : '<button class="btn ghost small" data-set>Règles</button>'}${live ? `<button class="btn ghost small" data-pause>${S.paused ? 'Reprendre' : 'Suspendre'}</button>` : ''}<button class="btn ghost small" data-lock>${S.locked ? 'Rouvrir la table' : 'Fermer aux nouveaux'}</button></span>` : ''}`;
    const b = (s, fn) => { const e = $(s, bar); if (e) e.onclick = () => fn(e); };
    b('[data-leave]', standUp);
    b('[data-more-tools]', e => e.setAttribute('aria-expanded', bar.classList.toggle('open')));
    b('[data-copy]', () => copy(`${location.origin}${location.pathname}#/rejoindre/${S.code}`));
    b('[data-away]', () => say('away', { on: !me().away })); b('[data-pause]', () => admin('pause', { on: !S.paused })); b('[data-bots]', moreBots);
    b('[data-lock]', () => admin('lock', { on: !S.locked })); b('[data-set]', editRules);
    const veil = $('.paused', root), stop = S.paused && live; $('.room', root).classList.toggle('frozen', stop); $('.room', root).classList.toggle('noir', S.game === 'triche'); $('.room', root).classList.toggle('bistrot', slate()); stage.inert = stop;
    if (veil.hidden === stop) { veil.hidden = !stop; veil.innerHTML = stop ? '<div><b>Table suspendue</b><p></p></div>' : ''; }
    if (stop) { $('p', veil).innerHTML = host() ? '<button class="btn">Reprendre la partie</button>' : 'L’administrateur va relancer la partie.'; const go = $('.btn', veil); if (go) go.onclick = () => admin('pause', { on: false }); }
    drawPeople(); $('.emotes', root).hidden = S.phase === 'lobby';
    if (S.game === 'quiz' && ['question', 'reveal'].includes(S.phase)) return quiz();
    quizKey = ''; stopFlash?.();
    // La vue est redessinée en entier : on garde le focus du clavier, et les positions d'où partent les jetons.
    const f = stage.contains(document.activeElement) ? document.activeElement.dataset.f : null;
    const from = Object.fromEntries($$('[data-seat]', stage).map(e => [e.dataset.seat, center($('.wager', e) || e)]));
    D.begin(!prev || (prev.phase !== S.phase && ['result', 'wait', 'bet', 'lobby', 'pause'].includes(prev.phase)));
    if (S.phase === 'lobby') lobby(); else if (S.game === 'triche' && TR.screen(stage, timer())); else if (S.phase === 'bill') AR.bill(stage, timer()); else if (S.phase === 'final') final(); else if (S.game === 'he') holdem(); else if (S.game === 'quiz') stage.innerHTML = '<p class="hush">Partie suspendue par l’administrateur.</p>'; else blackjack();
    D.end(); if (f) $(`[data-f="${f}"]`, stage)?.focus({ preventScroll: true });
    hush(); if (mine(S) && S.left > 0 && !S.paused) for (let k = 1; k <= 5; k++) if (S.left > k * 1000) ticks.push(setTimeout(() => sound('tick'), S.left - k * 1000));
    if (prev && live) { if (mine(S) && !mine(prev)) sound('turn'); (S.game === 'he' ? heEffects : S.game === 'quiz' ? () => {} : bjEffects)(prev, from); }
  }
  function drawPeople() {
    const quizRoom = S.game === 'quiz', coach = S.game === 'coach', list = quizRoom ? [...S.players].sort((a, b) => b.score - a.score) : S.players;
    people.innerHTML = `<h2>${plural(S.players.length, 'joueur')}${host() && !quizRoom && !slate() && !sealed() ? '<button class="btn ghost small" data-all>Donner la même somme à tous</button>' : ''}</h2><ul>${list.map(p => {
      const st = !p.online ? 'déconnecté' : p.bot ? `bot, ${LEVELS[p.bot].toLowerCase()}` : p.away ? 'en pause' : p.pass ? 'passe ce tour' : S.phase === 'vote' && p.answered ? 'a voté' : p.cleared ? 'innocenté' : p.answered ? 'a répondu' : S.phase === 'reveal' && p.ready ? 'prêt' : slate() ? AR.state(p) : '';
      return `<li data-who="${p.id}" class="${p.online ? '' : 'off'} ${p.id === S.you ? 'me' : ''}">${avatar(p.name, p.bot)}<span><b>${esc(p.name)}</b>${p.id === S.you ? ' (toi)' : ''}${p.id === S.host ? ' <em>admin</em>' : ''}${st ? `<small>${st}</small>` : ''}</span>
        <span class="purse">${quizRoom ? `${p.last ? `<small class="${p.last.ok ? 'up' : 'down'}">${p.last.ok ? '+' + nf(p.last.gain) : 'raté'}</small> ` : ''}<b>${nf(p.score)}</b> points` : slate() ? AR.tally(p.slate) : `<b>${nf(p.chips, 2)}</b> jetons${p.pending != null ? `<small>puis ${nf(p.pending)}</small>` : ''}${coach && p.dec ? `<small>${Math.round(p.good / p.dec * 100)} % de bons choix</small>` : ''}`}</span>
        ${host() && (!quizRoom || p.id !== S.you) ? `<button class="btn ghost small" data-p="${p.id}">Gérer</button>` : ''}</li>`; }).join('')}</ul>`;
    $$('[data-p]', people).forEach(b => (b.onclick = () => manage(b.dataset.p))); const all = $('[data-all]', people); if (all) all.onclick = () => manage('all');
  }
  function lobby() {
    const free = S.settings.max - S.players.length, on = S.players.filter(p => p.online), need = S.game === 'he' ? on.length < 2 && 'Il manque un adversaire' : S.game === 'triche' && !canStart(S.players.length, on.filter(p => !p.bot).length) && 'Il faut 4 joueurs, dont 3 humains';
    stage.innerHTML = `<div class="rail"><div class="felt lobby"><p>Donne ce code à tes amis</p><b class="bigcode">${S.code}</b><p class="note">${rulesText(S.game, S.settings)}</p>${slate() ? AR.rules() : ''}
      <ul class="waiting">${S.players.map(p => `<li>${avatar(p.name, p.bot)}<span>${esc(p.name)}</span></li>`).join('')}${Array.from({ length: Math.min(free, 9) }, () => '<li class="empty"><span class="av"></span><span>libre</span></li>').join('')}</ul>
      ${host() ? `<button class="btn big" data-f="start" ${need ? 'disabled' : ''}>${need || 'Lancer la partie'}</button>` : `<p>${esc(who(S.host)?.name || 'L’administrateur')} va lancer la partie.</p>`}</div></div>
      ${host() && free ? `<section class="botbox"><h2>Compléter avec des bots</h2>${levelPick(level)}<div class="actions"><button class="btn ghost" data-f="b1" data-b="1">Ajouter un bot</button><button class="btn ghost" data-f="ball" data-b="${free}">Remplir la table (${free})</button></div></section>` : ''}`;
    $('[data-f=start]', stage)?.addEventListener('click', () => admin('start')); bindLevel(stage, v => (level = v));
    $$('[data-b]', stage).forEach(b => (b.onclick = () => admin('bots', { n: +b.dataset.b, level })));
  }

  // ---------- Fenêtres de l'administrateur ----------
  function popup(html, submit, ok = 'Valider') {
    dlg.innerHTML = `<form method="dialog">${html}<div class="actions"><button class="btn" value="ok">${ok}</button><button type="button" class="btn ghost" data-x>Fermer</button></div></form>`;
    $('[data-x]', dlg).onclick = () => dlg.close(); $('form', dlg).onsubmit = () => submit($('form', dlg)); dlg.showModal();
  }
  function moreBots() { const free = S.settings.max - S.players.length; popup(`<h2>Ajouter des bots</h2><div class="fields"><label>Combien ?<input type="number" name="n" min="1" max="${free}" value="1" required></label></div>${levelPick(level)}<p class="note">Ils jouent dès la prochaine main, et cèdent leur place si un ami arrive.</p>`, f => admin('bots', { n: +f.n.value, level }), 'Ajouter'); bindLevel(dlg, v => (level = v)); }
  function editRules() { popup(`<h2>Règles de la table</h2>${fields(S.game, S.settings)}<p class="note">${S.phase === 'lobby' ? '' : 'Les changements s’appliquent à la prochaine main ou à la prochaine partie.'}</p>`, f => admin('settings', { settings: readFields(f) })); }
  function manage(id) {
    const p = who(id), money = S.game !== 'quiz' && !slate() && !sealed();
    if (!p && id !== 'all') return;
    popup(`<h2>${p ? esc(p.name) : 'Tous les joueurs'}</h2>${money ? `<label class="pseudo">Jetons<input type="number" name="chips" min="0" max="10000000" step="1" inputmode="numeric" value="${p ? Math.floor(p.pending ?? p.chips) : S.settings.chips}" required></label><p class="note">Si une main est en cours, le montant s’applique à la fin.</p>` : ''}
      ${p && id !== S.you ? `<div class="actions">${p.bot ? '' : '<button type="button" class="btn ghost" data-do="host">Nommer administrateur</button>'}<button type="button" class="btn ghost danger" data-do="kick">Retirer de la table</button></div>` : ''}`, f => money && admin('chips', { id, chips: +f.chips.value }));
    $$('[data-do]', dlg).forEach(b => (b.onclick = () => { dlg.close(); admin(b.dataset.do, { id }); }));
  }
  const broke = text => `<div class="broke"><p>${text} ${host() ? '' : 'L’administrateur peut t’en redonner.'}</p>${host() ? `<button class="btn" data-f="recave" data-recave>Reprendre ${nf(S.settings.chips)} jetons</button>` : ''}</div>`;
  const nextBtn = () => (S.phase === 'result' && !me().away ? `<div class="actions mid"><button class="btn big" data-f="next" data-next ${me().next ? 'disabled' : ''}>${me().next ? 'On attend les autres' : S.stand ? 'Voir mon bilan' : 'Main suivante'} <kbd>Entrée</kbd></button></div>` : '');
  function bindCommon() { $('[data-next]', stage)?.addEventListener('click', () => say('next')); $('[data-recave]', stage)?.addEventListener('click', () => { sound('chips'); admin('chips', { id: S.you, chips: S.settings.chips }); }); }
  const plate = (id, name, chips, extra = '') => { const p = who(id); return `<div class="plate">${avatar(name, p?.bot)}<span><b class="who">${id === S.you ? 'Toi' : esc(name)}</b><span class="stackn">${slate() ? AR.tally(p?.slate ?? 0) : nf(chips, 2)}</span></span>${p?.run > 1 ? `<em class="run" title="Mains gagnées de suite">${p.run} de suite</em>` : ''}${slate() && p?.guard ? AR.guard : ''}${extra}</div>`; };

  // ---------- Blackjack ----------
  const betOf = s => s.hands.reduce((n, h) => n + h.bet, 0);
  function blackjack() {
    const T = S.table, R = S.settings, m = me(), playing = S.phase === 'play', done = S.phase === 'result', turn = T.seats.find(s => s.turn), my = T.seats.find(s => s.id === S.you);
    for (const j of [0, 1]) D.prime([...T.seats.map(s => [`${s.id}:0:${j}`, s.hands.length === 1 ? s.hands[0].cards[j] : undefined]), ['d' + j, T.dealer[j]]]);
    const hand = (s, h, i) => `<div class="row ${h.on && s.hands.length > 1 ? 'active' : ''} ${h.total > 21 ? 'bust' : ''}"><div class="cards fan">${h.cards.map((c, j) => D.face(`${s.id}:${i}:${j}`, c)).join('')}</div><span class="tag">${h.hid ? `${h.total === 11 ? 'A' : h.total} + ?` : h.total > 21 ? 'Sauté' : h.total + (h.soft && h.total < 21 ? ' souple' : '')}</span>${h.result && h.total <= 21 ? `<span class="res ${h.net > 0 ? 'up' : h.net < 0 ? 'down' : ''}">${h.result}</span>` : ''}</div>`;
    const list = T.seats.length ? T.seats : S.players.map(p => ({ id: p.id, name: p.name, hands: [], idle: true })), n = list.length;
    const seat = (s, i) => { const x = n > 1 ? i / (n - 1) * 2 - 1 : 0, p = who(s.id), b = s.idle ? p.bet : betOf(s);
      return `<div class="seat ${s.turn ? 'active' : ''} ${s.id === S.you ? 'mine' : ''} ${done && s.net > 0 ? 'won' : ''}" data-seat="${s.id}" style="--lift:${((1 - x * x) * 34).toFixed(1)}px"><div class="hands">${s.hands.length ? s.hands.map((h, k) => hand(s, h, k)).join('') : '<div class="cards"><span class="card slot"></span></div>'}</div><div class="wager">${slate() ? AR.glasses(b) : pile(b)}<b>${b ? nf(b) : s.idle && (p.pass || p.away) ? 'passe' : ''}</b></div>${plate(s.id, s.name, p?.chips ?? 0)}</div>`; };
    const status = S.phase === 'pause' ? 'Table suspendue par l’administrateur.' : playing && turn ? (turn.id === S.you ? 'À toi de jouer' : `${esc(turn.name)} réfléchit…`) : S.phase === 'deal' ? 'Distribution…' : S.phase === 'dealer' ? 'Le croupier joue' : done ? (slate() ? AR.line(my) : resultLine(my)) : S.phase === 'bet' ? (m.bet ? 'Mise posée. Rien ne va plus…' : m.pass ? 'Tu passes ce tour' : 'Faites vos jeux') : '';
    const game = S.game === 'triche', on = my?.hands.find(h => h.on), dealing = game && S.phase === 'deal', over = slate() ? AR.over(timer()) : '';
    stage.innerHTML = `${game ? TR.strip() : slate() ? AR.strip() : ''}${over ? '<div class="barscene"><div class="under">' : ''}${dealing ? '<div class="cheatscene"><div class="under" inert>' : ''}<div class="rail"><div class="felt multi bjtable"><div class="shoe" aria-hidden="true"><i style="--s:${T.shoe}"></i></div><div class="row dealer" data-dealer><span class="who">Croupier</span><div class="cards">${T.dealer.length ? T.dealer.map((c, i) => D.face('d' + i, c)).join('') : '<span class="card slot"></span><span class="card slot"></span>'}</div>${T.up ? `<span class="tag">${T.up === 11 && T.dealer.filter(Boolean).length < 2 ? 'A' : T.up > 21 ? `${T.up}, il saute` : T.up}</span>` : '<span class="tag ghosted">&nbsp;</span>'}</div>${feltText(R)}<div class="seatrow arc7">${list.map(seat).join('')}</div>${dealing || over ? '' : timer()}${done && slate() ? AR.feed() : ''}</div></div>${over ? `</div>${over}</div>` : ''}
      ${dealing ? `</div>${TR.scene(timer())}</div>` : `<div class="dock">${game ? TR.hud() : ''}<h2 class="ask ${done && my ? (my.net > 0 ? 'up' : my.net < 0 ? 'down' : '') : ''}" aria-live="polite">${status}${game && T.can && on ? `<small>${on.total}${on.soft ? ' souple' : ''} contre ${T.up === 11 ? 'As' : T.up}</small>` : ''}${T.coach ? `<small>Coach : ${T.coach.ok ? 'bon choix' : `il fallait ${bj.MOVES[T.coach.best].toLowerCase()}`}</small>` : ''}</h2>${T.can ? `<div class="answers">${Object.entries(bj.MOVES).filter(([k]) => k !== 'R' || !slate() || R.surr).map(([k, l]) => `<button class="ans chip mv-${k}" data-f="m${k}" data-m="${k}" ${T.can[k] ? '' : 'disabled'}><span>${l}${k === 'R' && slate() && T.can.R ? ` (+${on.bet / 2})` : ''}</span><kbd>${LETTER[k]}</kbd></button>`).join('')}</div>` : S.phase === 'bet' && !m.away ? (slate() ? AR.bets(m) : betForm(m, R)) : over ? '' : nextBtn()}</div>`}${T.coach ? coachNote(T.coach) : ''}`;
    if (game) TR.bind(stage); if (slate()) AR.bind(stage); bindCommon(); $$('[data-m]', stage).forEach(b => (b.onclick = () => say('move', { move: b.dataset.m })));
    const f = $('.betform', stage); if (f) {
      const top = Math.floor(Math.min(R.limit, m.chips)), show = v => { bet = Math.min(top, Math.max(0, Math.floor(v) || 0)); if (+f.bet.value !== bet) f.bet.value = bet; const go = $('[data-f=go]', f); go.disabled = bet < R.min; $('.pilebox', f).innerHTML = pile(bet); };
      f.bet.oninput = () => show(+f.bet.value); show(bet);
      f.onsubmit = e => { e.preventDefault(); if (bet >= R.min) say('bet', { amount: bet }); };
      $$('[data-v]', f).forEach(b => (b.onclick = () => { sound('chip'); flyChips(center(b), center($('.pilebox', f)), +b.dataset.v); show(bet + +b.dataset.v); }));
      $('[data-clear]', f).onclick = () => { sound('rake'); show(0); }; $('[data-x2]', f).onclick = () => { sound('chips'); show(bet * 2); }; $('[data-max]', f).onclick = () => { sound('chips'); show(top); };
      $('[data-pass]', f)?.addEventListener('click', () => say('bet', { amount: 0 }));
    }
  }
  const resultLine = s => (!s ? 'Prochaine main dans un instant.' : s.net > 0 ? `Tu gagnes ${nf(s.net, 2)} jetons` : s.net < 0 ? `Tu perds ${nf(-s.net, 2)} jetons` : 'Tu récupères ta mise');
  function betForm(m, R) {
    if (m.chips < R.min) return broke(`Il te reste ${nf(m.chips, 2)} jetons, et la mise minimum est de ${nf(R.min)}.`);
    const top = Math.floor(Math.min(R.limit, m.chips)); if (bet === null || bet > top) bet = Math.min(top, Math.max(R.min, bet ?? R.min));
    const ds = Object.keys(CHIPS).map(Number).filter(d => d >= R.min / 2 && d <= Math.max(top, R.min)).slice(0, 5);
    return `<form class="betform" novalidate><div class="rack">${ds.map(d => `<button type="button" class="token" data-quiet="1" data-f="v${d}" data-v="${d}" style="--c:${CHIPS[d]}" aria-label="Ajouter ${d}"><span>${d >= 1000 ? d / 1000 + 'K' : d}</span></button>`).join('')}</div>
      <div class="betline"><span class="pilebox"></span><label class="sr" for="bet">Ta mise</label><input id="bet" name="bet" data-f="bet" type="number" inputmode="numeric" min="0" max="${top}" step="1" value="${bet}"><button type="button" class="btn ghost small" data-quiet="1" data-f="clr" data-clear>Effacer</button><button type="button" class="btn ghost small" data-quiet="1" data-f="x2" data-x2>Doubler</button><button type="button" class="btn ghost small" data-quiet="1" data-f="max" data-max>Maximum</button></div>
      <div class="actions mid"><button class="btn big" data-f="go">${m.bet ? 'Changer ma mise' : 'Miser'} <kbd>Entrée</kbd></button>${m.pass ? '' : '<button type="button" class="btn ghost" data-f="pass" data-pass>Passer ce tour</button>'}</div></form>`;
  }
  const coachNote = c => `<div class="verdict ${c.ok ? 'ok' : 'ko'}"><h2>${c.ok ? 'Bon choix' : `Il fallait ${bj.MOVES[c.best].toLowerCase()}`}</h2><p>${c.why}</p>${c.ok ? '' : `<p class="memo">${c.memo}</p>${evBars(c.ev, c.best, c.mv)}`}</div>`;
  function bjEffects(prev) {
    const T = S.table, P = prev.table, bank = $('[data-dealer]', stage) && center($('[data-dealer]', stage)); if (!T || !P || !bank) return;
    if (slate()) return AR.effects(prev, spot);
    if (S.phase === 'bet') for (const p of S.players) { const o = prev.players.find(x => x.id === p.id); if (p.bet && p.bet !== o?.bet) { flyChips(spot(p.id, '.av'), spot(p.id, '.wager'), p.bet); sound('chips', 280); } }
    if (P.seats.length) for (const s of T.seats) {
      const o = P.seats.find(x => x.id === s.id); if (!o) continue;
      if (betOf(s) > betOf(o)) { flyChips(spot(s.id, '.av'), spot(s.id, '.wager'), betOf(s) - betOf(o)); sound('chips', 250); }
      if (s.hands.filter(h => h.total > 21).length > o.hands.filter(h => h.total > 21).length) { sound('bad', 200); if (s.id === S.you) shake($('.rail', stage)); }
    }
    if (S.phase !== 'result' || prev.phase === 'result') return;
    if (T.up > 21) floatText(bank.x, bank.y, 'Le croupier saute !', 'gold');
    for (const s of T.seats) {
      const at = spot(s.id, '.wager'); if (!at) continue;
      if (s.net > 0) flyChips(bank, at, s.net, { delay: 120 }); else if (s.net < 0) flyChips(at, bank, -s.net, { delay: 120 });
      if (s.net) floatText(at.x, at.y - 30, signed(s.net, 2), s.net > 0 ? 'up' : 'down');
    }
    finale(T.seats.find(s => s.id === S.you), { big: s => s.hands.some(h => h.result === 'Blackjack !') && 'Blackjack !', unit: S.settings.min });
  }
  /** Le moment du résultat, à la mesure de ce qui vient d'être gagné. */
  function finale(s, { big, unit }) {
    if (!s) { sound('rake'); return; } const at = spot(s.id, '.av'), run = me().run;
    if (!s.net) return sound('push'); if (s.net < 0) return sound('lose', 150);
    const title = big(s) || (s.net >= unit * 40 ? 'Gros coup !' : run >= 3 ? `${run} de suite !` : '');
    if (title) { banner(title, `+${nf(s.net, 2)} jetons`); sound('jackpot'); coins(at.x, at.y, 40, 1.2); if (s.net >= unit * 40) rain(70); } else { sound('win'); coins(at.x, at.y, 16); } sparks(at.x, at.y, 30);
  }

  // ---------- Hold'em ----------
  function holdem() {
    const T = S.table, m = me();
    if (!T) { stage.innerHTML = `<div class="rail"><div class="felt lobby"><p>${S.phase === 'pause' ? 'Table suspendue par l’administrateur.' : m.chips > 0 ? 'Il faut au moins deux joueurs présents avec des jetons.' : ''}</p>${m.chips <= 0 ? broke('Tu n’as plus de jetons.') : host() && S.phase !== 'pause' ? '<button class="btn" data-more>Ajouter des bots</button>' : ''}</div></div>`; bindCommon(); $('[data-more]', stage)?.addEventListener('click', moreBots); return; }
    const O = T.opts, n = T.seats.length, turn = T.seats.find(s => s.id === T.turn), done = S.phase === 'result', mineS = T.seats.find(s => s.id === S.you), key = `${T.street}:${T.pot}:${O?.min}`, btn = T.seats.findIndex(s => s.button), first = Math.max(0, T.seats.findIndex(s => s.id === S.you));
    if (O && raiseKey !== key) { raiseKey = key; raise = O.min; }
    for (const j of [0, 1]) D.prime(T.seats.map((_, i) => { const s = T.seats[(btn + 1 + i) % n]; return [`${s.id}:${j}`, s.hole[j]]; }));
    const winners = T.seats.filter(s => s.net > 0).map(s => `${s.id === S.you ? 'Tu gagnes' : esc(s.name) + ' gagne'} ${nf(s.net)}${s.hand ? ` (${s.hand.toLowerCase()})` : ''}`).join(', ');
    const status = done ? winners || 'Pot partagé' : S.phase === 'runout' ? 'Tapis ! On déroule le tableau' : O ? 'À toi de parler' : turn ? `${esc(turn.name)} réfléchit…` : '';
    const pod = (s, i) => { const a = Math.PI / 2 + ((i - first + n) % n) / n * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), it = s.id === T.turn, won = done && s.won > 0 && s.net > 0;
      return `<div class="pod ${it ? 'active' : ''} ${s.folded ? 'folded' : ''} ${s.id === S.you ? 'mine' : ''} ${won ? 'won' : ''}" data-seat="${s.id}" style="--x:${x.toFixed(3)};--y:${y.toFixed(3)}"><div class="cards">${s.hole.map((c, k) => D.face(`${s.id}:${k}`, c, { conv: true })).join('')}</div>${plate(s.id, s.name, s.stack, s.button ? '<em class="btnd" title="Bouton">D</em>' : '')}${it ? timer() : ''}<small class="act">${s.hand || (s.folded ? 'Passe' : s.allIn ? 'Tapis' : LAST[s.last] || (s.sb && s.bet ? 'Petite blinde' : s.bb && s.bet ? 'Grosse blinde' : ''))}</small><div class="wager">${s.bet ? `${pile(s.bet)}<b>${nf(s.bet)}</b>` : ''}</div></div>`; };
    stage.innerHTML = `<div class="rail"><div class="felt multi hetable n${n}"><div class="middle"><p class="pot" data-pot>${pile(T.pot - T.seats.reduce((k, s) => k + s.bet, 0))}<span>Pot <b>${nf(T.pot)}</b></span></p><div class="cards board">${[0, 1, 2, 3, 4].map(i => (T.board[i] ? D.face('b' + i, T.board[i], { conv: true, gap: 220 }) : '<span class="card slot"></span>')).join('')}</div></div>${T.seats.map(pod).join('')}</div></div>
      <div class="dock"><h2 class="ask" aria-live="polite">${status}${mineS && T.mine && !done ? `<small>Ta main : ${T.mine.toLowerCase()}</small>` : ''}</h2>${O ? `<div class="acts"><div class="answers"><button class="ans chip mv-R" data-f="fold" data-a="fold"><span>Passer</span><kbd>P</kbd></button><button class="ans chip mv-S" data-f="call" data-a="call"><span>${O.call ? `Suivre ${nf(O.call)}` : 'Parole'}</span><kbd>S</kbd></button></div>${O.raise ? raiseForm(O, T) : ''}</div>` : !mineS && m.chips <= 0 ? broke('Tu n’as plus de jetons.') : nextBtn()}</div>`;
    bindCommon(); $$('[data-a]', stage).forEach(b => (b.onclick = () => say('act', { do: b.dataset.a })));
    const f = $('.raiseform', stage); if (f) {
      const set = v => { raise = Math.min(O.max, Math.max(O.min, Math.round(v) || O.min)); f.to.value = f.slide.value = raise; label(); }, label = () => { $('[data-f=raise] span', f).textContent = raise === O.max ? `Tapis (${nf(raise)})` : `Relancer à ${nf(raise)}`; };
      f.slide.oninput = () => set(+f.slide.value); f.to.onchange = () => set(+f.to.value); $$('[data-v]', f).forEach(b => (b.onclick = () => { sound('chip'); set(+b.dataset.v); })); f.onsubmit = e => { e.preventDefault(); set(+f.to.value); say('act', { do: 'raise', to: raise }); };
    }
  }
  function raiseForm(O, T) {
    const top = Math.max(...T.seats.map(s => s.bet)), pot = T.pot + O.call, quick = [['Minimum', O.min], ['½ pot', top + pot / 2], ['Pot', top + pot], ['Tapis', O.max]];
    return `<form class="raiseform bets" novalidate><div class="seg" role="group" aria-label="Montants rapides">${quick.map(([l, v]) => `<button type="button" data-quiet="1" data-f="q${l}" data-v="${Math.round(v)}">${l}</button>`).join('')}</div><input type="range" name="slide" data-f="slide" aria-label="Montant" min="${O.min}" max="${O.max}" value="${raise}"><input type="number" name="to" data-f="to" aria-label="Relancer à" min="${O.min}" max="${O.max}" value="${raise}"><button class="btn" data-f="raise"><span>${raise === O.max ? `Tapis (${nf(raise)})` : `Relancer à ${nf(raise)}`}</span><kbd>R</kbd></button></form>`;
  }
  function heEffects(prev, from) {
    const T = S.table, P = prev.table, pot = $('[data-pot]', stage) && center($('[data-pot]', stage)); if (!T || !pot) return;
    const fresh = !P || (prev.phase === 'result' && S.phase !== 'result');
    if (fresh) { for (const s of T.seats) if (s.bet) flyChips(spot(s.id, '.av'), spot(s.id, '.wager'), s.bet); sound('shuffle'); return; }
    const swept = T.street !== P.street || (S.phase !== 'play' && prev.phase === 'play');
    for (const s of T.seats) {
      const o = P.seats.find(x => x.id === s.id); if (!o) continue; const put = o.stack - (s.stack - s.won);
      if (s.folded && !o.folded) { sound('fold'); const c = spot(s.id, '.av'); if (c) floatText(c.x, c.y, 'Passe', 'soft'); }
      else if (put > 0) { if (!swept) flyChips(spot(s.id, '.av'), spot(s.id, '.wager'), put); sound('chips', 200); }
      else if (P.turn === s.id && T.turn !== s.id) sound('knock');
      if (s.allIn && !o.allIn) { sound('allin'); banner('Tapis !', s.id === S.you ? 'Tout est au milieu' : `${s.name} met tout au milieu`); shake($('.rail', stage)); }
      if (swept && (o.bet || put > 0) && from[s.id]) flyChips(from[s.id], pot, o.bet + Math.max(0, put));
    }
    if (swept) sound('rake', 150);
    if (S.phase !== 'result' || prev.phase === 'result') return;
    const mineS = T.seats.find(s => s.id === S.you);
    for (const s of T.seats) if (s.won) { const at = spot(s.id, '.av'); if (!at) continue; flyChips(pot, at, s.won, { delay: 350, onEnd: () => sparks(at.x, at.y, 24) }); if (s.net > 0) floatText(at.x, at.y - 34, '+' + nf(s.net), 'up'); }
    if (mineS && (mineS.net > 0 || !mineS.folded)) finale(mineS, { big: s => ['Full', 'Carré', 'Quinte flush', 'Quinte flush royale'].includes(s.hand) && s.hand + ' !', unit: S.settings.bb }); else sound('rake', 350);
  }

  // ---------- Quiz ----------
  function quiz() {
    const T = S.table, q = T.q, shown = S.phase === 'reveal', key = [S.phase, T.no, T.answered, me().ready].join();
    if (key === quizKey) return; quizKey = key; stopFlash?.(); // les réponses des autres ne redessinent pas la question
    const you = T.you, lock = T.answered || shown;
    const ans = q.kind === 'choice' ? q.options.map(o => `<button class="ans ${o.cls || ''} ${shown ? (T.good.includes(o.id) ? 'good' : o.id === T.answer ? 'wrong' : 'dim') : !lock ? '' : o.id === T.answer ? 'sent' : 'dim'}" data-a="${o.id}" ${lock || o.disabled ? 'disabled' : ''}><span>${o.label}</span><kbd>${o.key}</kbd></button>`).join('')
      : lock ? '' : q.kind === 'number' ? '<form class="number"><button type="button" class="btn ghost" data-step="-1" aria-label="Moins un">−</button><input type="number" step="1" inputmode="numeric" aria-label="Ta réponse" autocomplete="off" required><button type="button" class="btn ghost" data-step="1" aria-label="Plus un">+</button><button class="btn" type="submit">Valider</button></form>' : '<button class="btn wide" data-hold>Tout jeter</button>';
    const scene = q.kind === 'hold' ? `<div class="holds">${q.hand.map((c, i) => `<button class="hold" data-i="${i}" aria-pressed="${!!(T.answer >> i & 1)}" ${lock ? 'disabled' : ''}>${c}<span>Garder</span><kbd>${i + 1}</kbd></button>`).join('')}</div>` : q.scene;
    stage.innerHTML = `<div class="trainer"><p class="crumb">Question ${T.no + 1} sur ${T.of}</p><div class="felt"><div class="stage">${scene}</div>${timer()}</div><h2 class="ask">${q.prompt}</h2><div class="answers ${q.stack ? 'stack' : ''}">${ans}</div>
      ${shown ? `<div class="verdict ${you?.ok ? 'ok' : 'ko'}"><h2>${you?.ok ? `Juste, +${nf(you.gain)} points` : `${you?.had ? 'Raté' : 'Pas de réponse'} : <span>${T.right}</span>`}</h2><div class="why">${you?.explain || ''}</div><p class="memo">${T.memo}</p><div class="actions"><button class="btn" data-ready ${me().ready ? 'disabled' : ''}>${me().ready ? 'On attend les autres' : T.no + 1 < T.of ? 'Prêt pour la suite' : 'Voir le classement'}</button></div></div>` : T.answered ? '<p class="hush">Réponse envoyée. On attend les autres.</p>' : ''}</div>`;
    if (shown) { if (you) sound(you.ok ? 'ok' : 'bad'); $('[data-ready]', stage).onclick = () => say('ready'); return; }
    if (lock) return;
    const send = a => say('answer', { no: T.no, a });
    $$('.ans', stage).forEach(b => (b.onclick = () => send(b.dataset.a)));
    let held = 0; const hs = $$('.hold', stage), hb = $('[data-hold]', stage);
    hs.forEach((b, i) => (b.onclick = () => { held ^= 1 << i; b.setAttribute('aria-pressed', !!(held >> i & 1)); const n = hs.filter((_, j) => held >> j & 1).length; hb.textContent = n ? `Garder ${plural(n, 'carte')}` : 'Tout jeter'; }));
    if (hb) hb.onclick = () => send(held);
    const f = $('.number', stage); if (!f) return; const inp = $('input', f);
    $$('[data-step]', f).forEach(b => (b.onclick = () => { inp.value = (+inp.value || 0) + +b.dataset.step; })); f.onsubmit = e => { e.preventDefault(); if (inp.value !== '') send(inp.value); };
    if (q.flash) { f.hidden = true; flash(q, () => { f.hidden = false; inp.focus(); }); } else inp.focus();
  }
  function flash(q, ready) {
    const st = $('.stage', stage), { cards, ms } = q.flash; let i = 0, id; stopFlash = () => { clearTimeout(id); stopFlash = null; };
    const step = () => { if (i === cards.length) { st.innerHTML = '<p class="hush">Terminé.</p>'; return ready(); } st.innerHTML = `<div class="cards">${cards[i++]}</div><p class="hush">${i} / ${cards.length}</p>`; id = setTimeout(step, ms); };
    st.innerHTML = '<p class="hush">Prêt ? Garde le compte en tête.</p>'; id = setTimeout(step, 900);
  }
  let feted = false;
  function final() {
    const rank = [...S.players].sort((a, b) => b.score - a.score), w = rank[0];
    stage.innerHTML = `<div class="result"><h2 class="ask">${w.score ? `${esc(w.name)} l’emporte` : 'Personne n’a marqué'}</h2><ol class="podium">${rank.map((p, i) => `<li><span class="step">${i + 1}</span><b>${esc(p.name)}</b><span>${p.right} sur ${S.table.of} justes</span><span class="purse"><b>${nf(p.score)}</b> points</span></li>`).join('')}</ol>${host() ? '<div class="actions"><button class="btn" data-f="again">Rejouer</button></div>' : '<p class="hush">L’administrateur peut relancer une partie.</p>'}</div>`;
    if (w.id === S.you && w.score && !feted) celebrate(); feted = true;
    $('[data-f=again]', stage)?.addEventListener('click', () => { feted = false; admin('start'); });
  }

  const KEYS = { t: 'H', r: 'S', d: 'D', s: 'P', a: 'R' }, SAY = { p: 'fold', s: 'call' };
  const key = e => {
    if (!S || S.paused || dlg.open || e.ctrlKey || e.metaKey || e.altKey || e.repeat || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase(), press = s => { const b = $(s, stage); if (b && !b.disabled) { e.preventDefault(); b.click(); } };
    if (slate() && S.phase === 'bet' && /^[1-5]$/.test(k)) press(`[data-sip="${k}"]`);
    else if (k === 'enter' && !/^(BUTTON|A|SUMMARY)$/.test(e.target.tagName)) press('[data-f=go],[data-next]');
    else if (S.table?.can?.[KEYS[k]]) say('move', { move: KEYS[k] });
    else if (S.table?.opts) { if (SAY[k]) press(`[data-a=${SAY[k]}]`); else if (k === 'r') press('[data-f=raise]'); }
    else if (S.phase === 'question' && !S.table.answered) {
      const o = S.table.q.options?.find(x => x.key.toLowerCase() === k && !x.disabled); if (o) { e.preventDefault(); $(`.ans[data-a="${o.id}"]`, stage)?.click(); }
      else if (S.table.q.kind === 'hold' && /^[1-5]$/.test(k)) $(`.hold[data-i="${k - 1}"]`, stage)?.click();
    }
  };
  addEventListener('keydown', key);
  return () => { dead = true; hush(); stopFlash?.(); removeEventListener('keydown', key); net.close(); if (ses?.id) ses.finish().catch(() => {}); return !out && bilans.worth(last) ? '/bilan/' + code : ''; };
}
