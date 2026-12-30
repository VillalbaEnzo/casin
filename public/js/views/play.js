import { $, $$, nf, signed, plural, toast, esc, sound, celebrate } from '../util.js';
import { store, api, rules, Session, announce } from '../store.js';
import { bj, evBars, feltText, handName, LETTER, MOVE_KEYS, severity, upName } from '../games/blackjack.js';
import { dealing } from '../dealing.js';
import { Journal, judgeBj } from '../journal.js';
import { bilans } from '../bilans.js';
import { center, coins, floatText } from '../fx.js';
import { Table } from '../engine/bjtable.js';
import { martingale } from '../engine/edge.js';

// ---------- Table libre ----------
export function table(root) {
  const R = rules(), T = new Table(R), ses = new Session('bj', 'table', 'Table libre'), log = { hands: 0, dec: 0, good: 0 }, J = new Journal('libre');
  let bet = 25, steps = [], warn = null, tip = '', busy = false, sent = false, fresh = true;
  const D = dealing(150), chips = () => store.table.chips;
  const inPlay = () => T.phase === 'play' ? T.hands.reduce((n, h) => n + h.bet, 0) : 0;
  function view() {
    const play = T.phase === 'play', done = T.phase === 'done', can = T.can(), dv = T.vals(T.dealer);
    const hidden = play && !R.enhc, dTxt = !T.dealer.length ? '' : play ? bj.upLabel(T.up) : bj.handValue(dv).total;
    D.begin(fresh); fresh = false;
    if (T.hands.length === 1) D.prime([0, 1].flatMap(j => [[`h0:${j}`, T.hands[0].cards[j]], ...(j && !T.dealer[1] ? [] : [['d' + j, j && hidden ? null : T.dealer[j]]])]));
    T.hands.forEach((h, i) => D.prime(h.cards.map((c, j) => [`h${i}:${j}`, c]))); // ta carte d'abord, puis celles du croupier
    root.innerHTML = `<section class="trainer free-table"><div class="bar"><a class="quiet" href="#/jeu/bj">Se lever</a><span class="bank"><b>${nf(chips() - inPlay(), 1)}</b> jetons fictifs</span><span class="count">${log.dec ? `${Math.round(log.good / log.dec * 100)} % de bons choix` : ''}</span></div>
      <div class="felt"><div class="bjscene"><div class="row"><span class="who">Croupier</span><div class="cards">${T.dealer.length ? T.dealer.map((c, i) => D.face('d' + i, i && hidden ? null : c, { gap: done ? 480 : undefined })).join('') : '<span class="card slot"></span><span class="card slot"></span>'}</div>${dTxt ? `<span class="tag ${done ? 'late' : ''}">${dTxt}</span>` : ''}</div>${feltText(R)}
        <div class="hands">${T.hands.length ? T.hands.map((h, i) => { const v = bj.handValue(T.vals(h.cards)); return `<div class="row ${play && i === T.active ? 'active' : ''}"><div class="cards fan">${h.cards.map((c, j) => D.face(`h${i}:${j}`, c)).join('')}</div><span class="tag">${v.total}${v.soft && v.total < 21 ? ' souple' : ''} · mise ${h.bet}</span>${done ? `<span class="res late ${h.net > 0 ? 'up' : h.net < 0 ? 'down' : ''}">${h.result} ${signed(h.net, 1)}</span>` : ''}</div>`; }).join('') : '<div class="row"><div class="cards"><span class="card slot"></span><span class="card slot"></span></div></div>'}</div></div></div>
      ${play ? `<div class="answers">${Object.entries(bj.MOVES).map(([m, l]) => `<button class="ans chip mv-${m}" data-m="${m}" ${can[m] ? '' : 'disabled'}><span>${l}</span><kbd>${MOVE_KEYS[m]}</kbd></button>`).join('')}</div>` : betBar()}
      <div class="after ${done ? 'late' : ''}" aria-live="polite">${warn ? `<div class="verdict ko"><h2>Le coach lève un sourcil</h2><p>${bj.memo1(T.vals(T.hand.cards), T.up, R)}</p><div class="actions"><button class="btn" data-back>Je change d’avis</button><button class="btn ghost" data-force>${bj.MOVES[warn]} quand même</button></div></div>` : tip}${done ? review() : ''}</div></section>`;
    const wait = D.end(); $('.free-table', root).style.setProperty('--wait', wait + 'ms');
    if (done && wait) { const n = T.net; setTimeout(() => { if (T.phase !== 'done' || !$('.free-table', root)) return; const c = center($('.hands', root)); sound(n > 0 ? 'win' : n < 0 ? 'lose' : 'push'); if (n) floatText(c.x, c.y - 40, signed(n, 1), n > 0 ? 'up' : 'down'); if (n > 0) coins(c.x, c.y, 18); }, wait); }
    $$('[data-m]', root).forEach(b => (b.onclick = () => choose(b.dataset.m)));
    $$('[data-bet]', root).forEach(b => (b.onclick = () => { bet = +b.dataset.bet; view(); }));
    $('[data-deal]', root)?.addEventListener('click', deal); $('[data-rebuy]', root)?.addEventListener('click', rebuy);
    $('[data-back]', root)?.addEventListener('click', () => { warn = null; view(); }); $('[data-force]', root)?.addEventListener('click', () => { const m = warn; warn = null; act(m); });
    if (!play) $('[data-deal]', root)?.focus({ preventScroll: true });
  }
  function betBar() {
    if (chips() < 10) return `<div class="bets"><p>Plus assez de jetons. Ici, on recommence gratuitement. Dans un casino, c’est le moment où l’on rentre chez soi.</p><button class="btn" data-rebuy>Reprendre 1 000 jetons</button></div>`;
    if (bet > chips()) bet = [100, 50, 25, 10].find(b => b <= chips());
    return `<div class="bets"><div class="seg" role="group" aria-label="Mise">${[10, 25, 50, 100].map(b => `<button data-bet="${b}" aria-pressed="${b === bet}" ${b > chips() ? 'disabled' : ''}>${b}</button>`).join('')}</div><button class="btn" data-deal>${log.hands ? 'Main suivante' : 'Distribuer'} <kbd>Entrée</kbd></button></div>`;
  }
  function review() {
    const bad = steps.filter(s => !s.ok), won = T.net > 0, lost = T.net < 0;
    const head = !steps.length ? (won ? 'Blackjack servi' : 'Rien à décider sur cette main') : bad.length ? (won ? 'Gagné, mais mal joué' : lost ? 'Une erreur, et ça se paie' : 'Égalité malgré une erreur') : won ? 'Bien joué, bien payé' : lost ? 'Bien joué, mal tombé' : 'Bien joué, égalité';
    const sub = bad.length && won ? 'La chance a couvert l’erreur. Sur cent mains, elle ne la couvrira pas.' : !bad.length && lost && steps.length ? 'Tu as pris les bonnes décisions. Refais exactement pareil la prochaine fois.' : '';
    return `<div class="verdict ${bad.length ? 'ko' : 'ok'}"><h2>${head}</h2>${sub ? `<p>${sub}</p>` : ''}${steps.length ? `<ul class="steps">${steps.map(s => `<li class="${s.ok ? 'ok' : 'ko'}"><b>${s.ok ? '✓' : '✗'}</b> ${s.txt}</li>`).join('')}</ul>` : ''}${bad.length ? `<details><summary>Comprendre l’erreur</summary><p>${bad[0].why}</p>${evBars(bad[0].ev, bad[0].best, bad[0].mv)}</details>` : ''}</div>`;
  }
  function deal() {
    if (T.phase === 'play' || chips() < bet) return;
    steps = []; tip = ''; sent = false; fresh = true; sound('chips'); T.deal(bet, chips() - bet); if (T.shuffled) { toast('Le sabot est mélangé.', 1800); sound('shuffle'); }
    if (T.phase === 'done') settle(); view();
  }
  function choose(m) {
    if (!T.can()[m]) return;
    const best = bj.advise(T.vals(T.hand.cards), T.up, R, T.can());
    if (m !== best && !warn && store.user.settings.coach === 'before') { warn = m; view(); return; }
    warn = null; act(m);
  }
  function act(mv) {
    const v = T.vals(T.hand.cards), up = T.up, can = T.can(), best = bj.advise(v, up, R, can), ev = bj.evs(v, up, R, can), ok = mv === best;
    const why = bj.explain(v, up, R, best), name = `${handName(v)} contre ${upName(up)}`;
    steps.push({ ok, mv, best, ev, why, txt: ok ? `${name} : ${bj.MOVES[mv].toLowerCase()}` : `${name} : ${bj.MOVES[mv].toLowerCase()} au lieu de ${bj.MOVES[best].toLowerCase()} (${severity(ev[best] - ev[mv]).toLowerCase()})` });
    log.dec++; if (ok) log.good++; J.note(judgeBj(v, up, R, can, mv, T.hand.bet));
    // Une main de deux cartes alimente aussi la répétition espacée, sauf si une option manquait faute de jetons.
    const cell = bj.cellOf(v, up), full = best === bj.advise(v, up, R);
    if (cell && full) ses.attempt({ item: cell, answer: mv, correct: ok, cost: Math.max(0, ev[best] - ev[mv]), ms: 5000 }).catch(() => {});
    sound(ok ? 'tick' : 'bad');
    tip = ok ? '' : `<p class="coach"><b>Coach :</b> ${bj.memo1(v, up, R)}</p>`;
    T.act(mv); if (T.phase === 'done') { tip = ''; settle(); }
    view();
  }
  async function settle() {
    if (sent) return; sent = true; log.hands++; J.hand(T.net);
    const body = { net: T.net, dec: steps.length, good: steps.filter(s => s.ok).length };
    store.table.chips = Math.max(0, chips() + T.net); // affichage immédiat, le serveur confirme
    try { const r = await ses.queue(() => api('POST', '/table', body)); if (T.phase !== 'play') store.table = r.table; if (r.badges.length) { announce(r.badges); celebrate(); } } catch (e) { toast(esc(e.message)); }
  }
  async function rebuy() { if (busy) return; busy = true; try { store.table = (await api('POST', '/table', { rebuy: true })).table; view(); } catch (e) { toast(esc(e.message)); } busy = false; }
  const key = e => {
    if (e.ctrlKey || e.metaKey || e.altKey || warn) return;
    if (T.phase === 'play') { const m = Object.keys(MOVE_KEYS).find(k => MOVE_KEYS[k].toLowerCase() === e.key.toLowerCase()); if (m) choose(m); }
    else if (e.key === 'Enter' && !['BUTTON', 'A', 'SUMMARY'].includes(document.activeElement?.tagName)) deal();
  };
  addEventListener('keydown', key); view();
  return () => {
    removeEventListener('keydown', key); if (ses.id) ses.finish().catch(() => {});
    if (!log.hands && !log.dec) return ''; bilans.save('libre', J.report({ rules: R, fed: true })); return '/bilan/libre';
  };
}

// ---------- Grille à blanc ----------
export function grid(root) {
  let k = 'h', brush = 'H', fill = {}, marked = null, down = false;
  const names = { h: 'Mains dures', s: 'Mains souples', p: 'Paires' }, up = () => (down = false);
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  function view() {
    const R = rules(), ids = bj.ROWS[k].flatMap(v => bj.UPS.map(u => bj.cellId(k, v, u))), n = ids.filter(i => fill[i]).length;
    const moves = Object.keys(bj.MOVES).filter(m => (m !== 'P' || k === 'p') && (m !== 'R' || R.surr));
    root.innerHTML = `<header class="gh"><a class="quiet" href="#/jeu/bj">Retour au blackjack</a><h1>Grille à blanc</h1><p>Choisis un coup, puis peins les cases où il s’applique. Clique ou fais glisser.</p></header>
      <div class="gridtools"><div class="seg" role="group" aria-label="Table">${Object.entries(names).map(([x, t]) => `<button data-k="${x}" aria-pressed="${x === k}">${t}</button>`).join('')}</div>
      <div class="brushes" role="group" aria-label="Coup à peindre">${moves.map(m => `<button class="mv mv-${m}" data-b="${m}" aria-pressed="${m === brush}" ${marked ? 'disabled' : ''}>${LETTER[m]} <span>${bj.MOVES[m]}</span></button>`).join('')}</div></div>
      <div class="paint">${bjGrid(R)}</div><div class="actions">${marked ? '<button class="btn" data-new>Recommencer</button>' : `<button class="btn" data-check ${n < ids.length ? 'disabled' : ''}>${n < ids.length ? `Encore ${plural(ids.length - n, 'case')}` : 'Corriger'}</button>`}</div>
      <div class="after" aria-live="polite">${marked ? `<div class="verdict ${marked.good === marked.total ? 'ok' : 'ko'}"><h2>${marked.good} / ${marked.total}</h2><p>${marked.good === marked.total ? 'Toute la table, de mémoire. Rien à redire.' : 'Les cases cerclées étaient fausses. Elles montrent maintenant la bonne réponse.'}</p></div>` : ''}</div>`;
    $$('[data-k]', root).forEach(b => (b.onclick = () => { k = b.dataset.k; if (brush === 'P' && k !== 'p') brush = 'H'; fill = {}; marked = null; view(); }));
    $$('[data-b]', root).forEach(b => (b.onclick = () => { brush = b.dataset.b; $$('[data-b]', root).forEach(x => x.setAttribute('aria-pressed', x === b)); }));
    $('[data-new]', root)?.addEventListener('click', () => { fill = {}; marked = null; view(); });
    $('[data-check]', root)?.addEventListener('click', () => check(ids, R));
    if (!marked) {
      const put = b => { if (!b) return; fill[b.dataset.id] = brush; b.className = 'mv mv-' + brush; b.textContent = LETTER[brush]; b.setAttribute('aria-label', b.dataset.n + ' : ' + bj.MOVES[brush]); const left = ids.filter(i => !fill[i]).length, c = $('[data-check]', root); c.disabled = left > 0; c.textContent = left ? `Encore ${plural(left, 'case')}` : 'Corriger'; };
      const p = $('.paint', root), at = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-id]');
      p.onpointerdown = e => { const b = at(e); if (b) { down = true; put(b); } }; p.onpointermove = e => { if (down) put(at(e)); };
      p.onclick = e => { if (!e.detail) put(e.target.closest('[data-id]')); }; // clavier
    }
  }
  const bjGrid = R => `<table class="strat"><thead><tr><th></th>${bj.UPS.map(u => `<th scope="col">${bj.upLabel(u)}</th>`).join('')}</tr></thead><tbody>${bj.ROWS[k].map(v => `<tr><th scope="row">${bj.rowLabel(k, v)}</th>${bj.UPS.map(u => { const id = bj.cellId(k, v, u), n = `${bj.rowLabel(k, v)} contre ${bj.upLabel(u)}`, s = marked ? bj.solveCell(id, R) : fill[id]; return `<td><button data-id="${id}" data-n="${n}" aria-label="${n}${s ? ' : ' + bj.MOVES[s] : ' : vide'}" class="${s ? 'mv mv-' + s : ''} ${marked && fill[id] !== s ? 'miss' : ''}">${s ? LETTER[s] : ''}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
  async function check(ids, R) {
    marked = { total: ids.length, good: ids.filter(i => fill[i] === bj.solveCell(i, R)).length }; view();
    if (marked.good === marked.total) celebrate();
    try { await new Session('bj', 'grid', `Grille à blanc : ${names[k].toLowerCase()}`).finish({ total: marked.total, correct: marked.good }); } catch (e) { toast(esc(e.message)); }
  }
  view(); return () => { removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
}

// ---------- Martingale ----------
export function simulator(root) {
  root.innerHTML = `<header class="gh"><a class="quiet" href="#/jeu/ed">Retour aux maths</a><h1>La martingale, 40 fois</h1><p>Quarante joueurs misent sur Rouge et doublent après chaque perte. Chacun part avec 1 000 jetons, table limitée à 1 000, roulette à un seul zéro.</p></header>
    <form class="simform"><label>Mise de départ<select name="bet"><option>5</option><option selected>10</option><option>25</option></select></label><label>Nombre de tours<select name="spins"><option>50</option><option selected>200</option><option>500</option></select></label><button class="btn">Relancer</button></form><div class="sim"></div>`;
  const f = $('.simform', root), W = 760, H = 320, L = 52, B = 28;
  const run = () => {
    const bet = +f.bet.value, spins = +f.spins.value, runs = Array.from({ length: 40 }, () => martingale({ bet, spins })), big = Array.from({ length: 4000 }, () => martingale({ bet, spins }).end);
    const max = Math.max(...runs.flatMap(r => r.path)) * 1.05, x = i => L + i / spins * (W - L - 8), y = v => H - B - v / max * (H - B - 10), ends = runs.map(r => r.end), up = ends.filter(e => e > 1000).length;
    const avg = big.reduce((a, b) => a + b, 0) / big.length - 1000, half = ends.filter(e => e < 500).length, st = max > 2500 ? 1000 : 500;
    $('.sim', root).innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Évolution de la cagnotte de 40 joueurs">${Array.from({ length: Math.floor(max / st) + 1 }, (_, i) => `<line class="gl" x1="${L}" x2="${W - 8}" y1="${y(i * st)}" y2="${y(i * st)}"/><text x="${L - 8}" y="${y(i * st) + 4}" text-anchor="end">${nf(i * st)}</text>`).join('')}
      <text x="${L}" y="${H - 6}">0 tour</text><text x="${W - 8}" y="${H - 6}" text-anchor="end">${spins} tours</text>${runs.map((r, i) => `<path class="${r.end > 1000 ? 'pos' : 'neg'}" d="M${r.path.map((v, j) => `${x(j).toFixed(1)} ${y(v).toFixed(1)}`).join('L')}"><title>Joueur ${i + 1} : ${nf(r.end)} jetons</title></path>`).join('')}<line class="base" x1="${L}" x2="${W - 8}" y1="${y(1000)}" y2="${y(1000)}"/></svg>
      <ul class="legend"><li><span class="ln pos"></span>finit gagnant</li><li><span class="ln neg"></span>finit perdant ou à égalité</li></ul>
      <dl class="facts big"><div><dt>Joueurs gagnants</dt><dd>${up} sur 40</dd></div><div><dt>Ont perdu plus de la moitié</dt><dd>${half} sur 40</dd></div><div><dt>Résultat moyen (4 000 essais)</dt><dd>${signed(avg)}</dd></div></dl><p class="prose">Beaucoup de lignes montent doucement : c’est ce qui rend la méthode séduisante. Puis une série noire efface d’un coup des dizaines de petits gains. La moyenne, elle, reste négative quels que soient les réglages.</p>`;
  };
  f.onsubmit = e => { e.preventDefault(); run(); }; f.onchange = run; run();
}
