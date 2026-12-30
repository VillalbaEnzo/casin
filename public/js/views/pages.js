import { $, $$, esc, nf, plural, meter, toast, localDay, signed } from '../util.js';
import { store, api, apply, leaveGuest, level, goal, mastery, dueItems, rules, saveSettings, BADGES, BOXES, MASTERED } from '../store.js';
import { GAMES, ctx, nextLesson, gameOf } from '../games/index.js';
import { bj, strategyTable, legend, LETTER, handName } from '../games/blackjack.js';
import { allBets } from '../games/edge.js';
import { together, codeForm, bindCode } from './tables.js';

// ---------- Tableau de bord ----------
export function training(root) {
  const due = dueItems().filter(i => !i.id.startsWith('bj:why')).length, lv = level(store.user.xp), g = goal(), left = Math.max(0, g - store.today);
  const started = store.items.size > 0, path = GAMES.map(x => [x, nextLesson(x)]).find(([, l]) => l);
  const headline = !started ? 'Prêt pour ta première leçon ?' : due ? `${plural(due, 'question')} à revoir` : left ? 'Rien à revoir. Du neuf ?' : 'Objectif du jour atteint';
  const sub = !started ? 'Tout part de la carte du croupier. Trois minutes de cours, douze mains à jouer.' : due ? 'Elles reviennent maintenant parce que c’est le moment où tu commences à les oublier.' : left ? 'Tes acquis tiennent. C’est le bon moment pour avancer dans le parcours.' : 'La mémoire se consolide aussi entre les séances. À demain, ou continue pour le plaisir.';
  const cta = started && due ? '<a class="btn" href="#/seance">Lancer la révision</a>' : path ? `<a class="btn" href="#/lecon/${path[1].id}">${started ? 'Leçon suivante' : 'Commencer'} : ${esc(path[1].title)}</a>` : '<a class="btn" href="#/table">Jouer à la table libre</a>';
  root.innerHTML = `<section class="today"><div class="lead"><h1>${headline}</h1><p>${sub}</p><div class="actions">${cta}${started && due && path ? `<a class="btn ghost" href="#/lecon/${path[1].id}">Leçon : ${esc(path[1].title)}</a>` : ''}</div></div>
    <div class="goal"><div class="stack" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i class="${i < Math.floor(store.today / g * 10) ? 'on' : ''}"></i>`).join('')}</div><div><b>${nf(store.today)} / ${g}</b><span>réponses aujourd’hui</span><b>${plural(store.streak.days, 'jour')}</b><span>${store.streak.doneToday || !store.streak.days ? 'de suite' : 'de suite, à prolonger aujourd’hui'}</span></div></div></section>
    <section><h2>Choisis ta discipline</h2><ul class="tables">${GAMES.map(x => { const ids = x.items(), m = mastery(ids), n = nextLesson(x), L = x.lessons(ctx()); return `<li><a href="#/jeu/${x.id}"><span class="mark ${x.mark === '♥' || x.mark === '♦' ? 'red' : ''}" aria-hidden="true">${x.mark}\uFE0E</span><span class="t"><b>${x.name}</b><span>${x.short}</span></span><span class="m">${meter(m, `Progression ${Math.round(m * 100)} %`)}<small>${Math.round(m * 100)} % du chemin · ${L.filter(l => store.lessons.get(l.id)?.passed).length}/${L.length} leçons</small></span></a></li>`; }).join('')}</ul></section>
    ${together('entrainement')}
    <p class="lvl">Niveau ${lv.n}, ${lv.title.toLowerCase()} ${meter(lv.frac, `${nf(lv.into)} sur ${nf(lv.span)} XP`)} <span>${nf(lv.span - lv.into)} XP avant le niveau ${lv.n + 1}</span></p>`;
  bindCode(root);
}

// ---------- Page d'un jeu ----------
export function game(root, id) {
  const g = GAMES.find(x => x.id === id); if (!g) { location.hash = '#/entrainement'; return; }
  const L = g.lessons(ctx()), nx = nextLesson(g);
  root.innerHTML = `<header class="gh"><a class="quiet" href="#/entrainement">Retour à l’entraînement</a><h1>${g.name}</h1><p>${g.edge}</p></header>
    ${id === 'bj' ? rulePicker() : ''}
    <div class="cols"><section><h2>Le parcours</h2><ol class="path">${L.map((l, i) => { const s = store.lessons.get(l.id); return `<li class="${s?.passed ? 'done' : l === nx ? 'next' : ''}"><a href="#/lecon/${l.id}"><span class="step">${s?.passed ? '✓' : i + 1}</span><span><b>${l.title}</b><small>${l.goal}${s ? ` · meilleur score ${s.best} %` : ''}</small></span></a></li>`; }).join('')}</ol></section>
    <section><h2>S’entraîner</h2><ul class="modes">${g.modes.map(m => `<li><a href="#/entrainement/${id}/${m.id}"><b>${m.name}</b><span>${m.desc}</span></a></li>`).join('')}${id === 'bj' ? '<li><a href="#/grille"><b>Grille à blanc</b><span>Remplis la table de mémoire.</span></a></li><li><a href="#/table"><b>Table libre</b><span>Des mains complètes, avec un coach.</span></a></li>' : ''}${id === 'ed' ? '<li><a href="#/martingale"><b>Simulateur de martingale</b><span>Regarde 40 joueurs doubler après chaque perte.</span></a></li>' : ''}</ul></section></div>
    <section class="mastery"><h2>Ta maîtrise</h2>${id === 'bj' ? bjMap() : itemList(g)}</section>
    ${id === 'ed' ? `<section><h2>Ce que coûte chaque mise</h2><p class="note">Avantage de la maison, en % de la mise. Le signe ≈ indique un ordre de grandeur qui dépend des règles ou de la machine.</p>${allBets()}</section>` : ''}`;
  if (id === 'bj') { bindRules(root); bindMap(root); }
}
function rulePicker() {
  const r = rules(), cur = Object.entries(bj.PRESETS).find(([, p]) => JSON.stringify(bj.cleanRules(p.rules)) === JSON.stringify(r))?.[0];
  return `<section class="rules"><h2>Où comptes-tu jouer ?</h2><div class="opts" role="group" aria-label="Règles de la table">${Object.entries(bj.PRESETS).map(([k, p]) => `<button data-preset="${k}" aria-pressed="${k === cur}"><b>${p.name}</b><span>${p.desc}</span></button>`).join('')}</div>
    <div class="checks">${[['h17', 'Le croupier tire à 17 souple'], ['enhc', 'Pas de carte cachée'], ['surr', 'Abandon autorisé']].map(([k, t]) => `<label><input type="checkbox" data-rule="${k}" ${r[k] ? 'checked' : ''} ${k === 'surr' && r.enhc ? 'disabled' : ''}> ${t}</label>`).join('')}</div><p class="note">Les règles changent d’un casino à l’autre. Lis celles affichées à la table avant de t’asseoir.</p></section>`;
}
function bindRules(root) {
  const set = async nr => {
    nr = bj.cleanRules(nr); const old = rules(), diff = bj.allCells().filter(id => bj.solveCell(id, old) !== bj.solveCell(id, nr));
    try { await saveSettings({ rules: nr, forget: diff }); const y = scrollY; game(root, 'bj'); scrollTo(0, y); if (diff.length) toast(`<b>${plural(diff.length, 'case')} ${diff.length > 1 ? 'changent' : 'change'} de réponse</b><span>À réapprendre : le reste de ta maîtrise est conservé.</span>`); } catch (e) { toast(esc(e.message)); }
  };
  $$('[data-preset]', root).forEach(b => (b.onclick = () => set(bj.PRESETS[b.dataset.preset].rules)));
  $$('[data-rule]', root).forEach(b => (b.onchange = () => set({ ...rules(), [b.dataset.rule]: b.checked })));
}
const boxLegend = () => `<ul class="legend">${BOXES.map((b, i) => `<li><span class="bx b${i}"></span>${b}</li>`).join('')}</ul>`;
let mapMode = 'progress';
function bjMap() {
  const r = rules(), cell = (id, mv) => { const it = store.items.get(id), b = it?.box || 0, show = mapMode === 'table'; return `<td class="${show ? 'mv mv-' + mv : 'bx b' + b}"><button data-cell="${id}" aria-label="${gameOf(id).itemName(id)}${show ? ' : ' + bj.MOVES[mv] : ' : ' + BOXES[b]}">${show ? LETTER[mv] : ''}</button></td>`; };
  return `<div class="mapbar"><div class="seg" role="group" aria-label="Affichage"><button data-map="progress" aria-pressed="${mapMode === 'progress'}">Ma progression</button><button data-map="table" aria-pressed="${mapMode === 'table'}">Les réponses</button></div>${mapMode === 'table' ? legend() : boxLegend()}</div>
    <div class="maps">${[['h', 'Mains dures'], ['s', 'Mains souples'], ['p', 'Paires']].map(([k, t]) => `<div><h3>${t}</h3>${strategyTable(k, bj.ROWS[k], r, cell)}</div>`).join('')}</div><p class="cellinfo" aria-live="polite">Choisis une case pour voir la règle et ton historique. En colonne : la carte du croupier.</p>`;
}
function bindMap(root) {
  $$('[data-map]', root).forEach(b => (b.onclick = () => { mapMode = b.dataset.map; $('.mastery', root).innerHTML = '<h2>Ta maîtrise</h2>' + bjMap(); bindMap(root); }));
  $$('[data-cell]', root).forEach(b => (b.onclick = () => {
    const id = b.dataset.cell, { k, v, up } = bj.parseCell(id), c = bj.cardsFor(k, v, () => 0), r = rules(), it = store.items.get(id), mv = bj.advise(c, up, r);
    $$('[data-cell].sel', root).forEach(x => x.classList.remove('sel')); b.classList.add('sel');
    $('.cellinfo', root).innerHTML = `<b>${handName(c)} contre ${bj.upLabel(up)} : ${bj.MOVES[mv].toLowerCase()}.</b> ${bj.explain(c, up, r, mv)} <span>${it ? `${it.correct}/${it.seen} justes. ${dueText(it)}` : 'Jamais vue.'}</span>`;
  }));
}
const dueText = it => { const d = it.due - Date.now(); return d <= 0 ? 'À revoir maintenant.' : d < 864e5 ? 'À revoir dans la journée.' : `À revoir dans ${plural(Math.round(d / 864e5), 'jour')}.`; };
const itemList = g => `${boxLegend()}<ul class="items">${g.items().map(id => { const it = store.items.get(id); return `<li><span class="bx b${it?.box || 0}" title="${BOXES[it?.box || 0]}"></span><span>${g.itemName(id)}</span><small>${it ? `${it.correct}/${it.seen}` : ''}</small></li>`; }).join('')}</ul>`;

// ---------- Profil ----------
export function profile(root) {
  const u = store.user, lv = level(u.xp), n = store.days.reduce((a, d) => a + d.n, 0), ok = store.days.reduce((a, d) => a + d.ok, 0), known = [...store.items.values()].filter(i => i.box >= MASTERED).length;
  const weak = [...store.items.values()].filter(i => i.seen > 1 && i.box <= 2 && i.correct < i.seen).sort((a, b) => a.correct / a.seen - b.correct / b.seen || b.lapses - a.lapses).slice(0, 6);
  const have = new Map(store.badges.map(b => [b.id, b])), dt = t => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  root.innerHTML = `<header class="gh"><h1>${esc(u.name)}</h1><p>Niveau ${lv.n}, ${lv.title.toLowerCase()}. ${nf(u.xp)} XP.</p>${store.guest ? '<p class="note">Tu joues en invité : tout ce qui est sur cette page s’efface quand tu la fermes ou la recharges. <a href="#/">Se connecter pour sauvegarder la suite</a></p>' : ''}</header>
    <dl class="facts big"><div><dt>Cases maîtrisées</dt><dd>${known}</dd></div><div><dt>Réussite, 28 jours</dt><dd>${n ? Math.round(ok / n * 100) + ' %' : 'Aucune donnée'}</dd></div><div><dt>Meilleure série</dt><dd>${u.bestCombo}</dd></div><div><dt>Jours de suite</dt><dd>${store.streak.days}</dd></div></dl>
    <section><h2>Les 28 derniers jours</h2>${activity()}</section>
    ${weak.length ? `<section><h2>Tes points faibles</h2><ul class="recall">${weak.map(i => `<li><b>${gameOf(i.id).itemName(i.id)}</b><span>${i.correct} sur ${i.seen}</span></li>`).join('')}</ul><a class="btn ghost" href="#/seance/faibles">Les travailler</a></section>` : ''}
    ${store.guest ? '' : `<section><h2>Badges</h2><ul class="badges">${Object.entries(BADGES).map(([id, [t, d]]) => `<li class="${have.has(id) ? 'got' : ''}"><b>${t}</b><span>${d}</span><small>${have.has(id) ? 'Obtenu le ' + dt(have.get(id).at) : 'À décrocher'}</small></li>`).join('')}</ul></section>`}
    <section><h2>Dernières séances</h2>${store.sessions.length ? `<div class="scroll"><table class="plain wide"><thead><tr><th>Date</th><th>Séance</th><th>Réussite</th><th>Durée</th><th>XP</th></tr></thead><tbody>${store.sessions.slice(0, 12).map(s => `<tr><td>${dt(s.at)}</td><td>${esc(s.label)}</td><td>${s.correct}/${s.total}</td><td>${s.end ? plural(Math.max(1, Math.round((s.end - s.at) / 6e4)), 'min', 'min') : ''}</td><td>${signed(s.xp)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note">Ta première séance apparaîtra ici.</p>'}</section>
    <section><h2>Réglages</h2><div class="settings"><label>Objectif quotidien<select data-set="goal">${[10, 20, 40, 80].map(x => `<option ${x === goal() ? 'selected' : ''} value="${x}">${x} réponses</option>`).join('')}</select></label><label>À la table libre, le coach parle<select data-set="coach"><option value="after">après mon choix</option><option value="before" ${u.settings.coach === 'before' ? 'selected' : ''}>avant une erreur</option></select></label><label class="check"><input type="checkbox" data-set="sound" ${u.settings.sound !== false ? 'checked' : ''}> Sons</label></div>
      <div class="actions"><button class="btn ghost" data-act="logout">${store.guest ? 'Quitter le mode invité' : 'Se déconnecter'}</button><button class="btn ghost" data-act="reset">Remettre ma progression à zéro</button>${store.guest ? '' : '<button class="btn ghost" data-act="delete">Supprimer mon compte</button>'}</div></section>`;
  $$('[data-set]', root).forEach(e => (e.onchange = async () => { try { await saveSettings({ [e.dataset.set]: e.type === 'checkbox' ? e.checked : e.dataset.set === 'goal' ? +e.value : e.value }); toast('Réglage enregistré.', 1800); } catch (x) { toast(esc(x.message)); } }));
  const sure = { reset: 'Tout effacer, sans retour ?', delete: 'Supprimer définitivement ?' };
  $$('[data-act]', root).forEach(b => (b.onclick = async () => {
    const a = b.dataset.act;
    if (sure[a] && !b.dataset.armed) { const t = b.textContent; b.dataset.armed = 1; b.textContent = sure[a]; b.classList.add('danger'); setTimeout(() => { delete b.dataset.armed; b.textContent = t; b.classList.remove('danger'); }, 4000); return; }
    if (a === 'logout' && store.guest) { leaveGuest(); location.hash = '#/'; return; }
    try { apply(a === 'logout' ? await api('POST', '/auth/logout', {}) : a === 'reset' ? await api('POST', '/reset', {}) : await api('DELETE', '/me', {})); if (a === 'reset') { toast('Progression effacée.'); profile(root); } else location.hash = '#/'; } catch (e) { toast(esc(e.message)); }
  }));
}
function activity() {
  const by = new Map(store.days.map(d => [d.day, d])), max = Math.max(goal(), ...store.days.map(d => d.n)), days = Array.from({ length: 28 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 27 + i); return d; });
  return `<div class="activity" role="img" aria-label="Réponses par jour sur 28 jours"><i class="line" style="bottom:${goal() / max * 100}%"><span>objectif</span></i>${days.map(d => { const x = by.get(localDay(d)), t = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }); return `<div data-tip="${t} : ${x ? `${plural(x.n, 'réponse')}, ${Math.round(x.ok / x.n * 100)} % justes` : 'aucune réponse'}"><i style="height:${x ? Math.max(3, x.n / max * 100) : 0}%"></i></div>`; }).join('')}</div>`;
}
