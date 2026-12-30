import { $, $$, card, esc, nf, plural, sound, toast } from '../util.js';
import { store, rules } from '../store.js';
import { net, seats } from '../net.js';
import { HANDS } from '../engine/tricheur.js';
import { TABLES, TOPICS, DEFAULTS, LEVELS, LEVEL_TEXT, cleanCode } from '../engine/tables.js';

const go = h => { location.hash = h; };
const SIDES = { jeux: ['une table de jeu', '#/jeux', 'Retour aux jeux'], entrainement: ['un entraînement à plusieurs', '#/entrainement', 'Retour à l’entraînement'] };
const myName = () => sessionStorage.getItem('casin:pseudo') || (store.user?.name.slice(0, 16) || '');

// ---------- Réglages d'une table (création et modification) ----------
const num = (n, label, s, min, max) => `<label>${label}<input type="number" inputmode="numeric" name="${n}" value="${s[n]}" min="${min}" max="${max}" required></label>`;
const sel = (n, label, s, o) => `<label>${label}<select name="${n}">${Object.entries(o).map(([v, t]) => `<option value="${v}" ${String(s[n]) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
const chk = (n, label, s) => `<label class="check"><input type="checkbox" name="${n}" ${s[n] ? 'checked' : ''}> ${label}</label>`;
const bjRules = s => `<div class="checks">${chk('h17', 'Le croupier tire à 17 souple', s)}${chk('enhc', 'Pas de carte cachée', s)}${chk('surr', 'Abandon autorisé', s)}</div>`;
export function fields(game, s) {
  const max = num('max', 'Joueurs maximum', s, 2, TABLES[game].max);
  if (game === 'quiz') return `<div class="fields">${sel('topic', 'Sujet', s, TOPICS)}${num('n', 'Nombre de questions', s, 3, 50)}${num('time', 'Secondes par question', s, 5, 120)}${max}</div><p class="note">Règles de blackjack utilisées pour les réponses :</p>${bjRules(s)}`;
  const chips = num('chips', 'Jetons de départ par joueur', s, 1, 1000000), time = num('time', 'Secondes pour jouer', s, 5, 120);
  if (game === 'he') return `<div class="fields">${chips}${num('sb', 'Petite blinde', s, 1, 100000)}${num('bb', 'Grosse blinde', s, 2, 200000)}${time}${max}</div>`;
  if (game === 'triche') return `<div class="fields">${chips}${num('min', 'Mise minimum', s, 1, 100000)}${num('limit', 'Mise maximum', s, 1, 1000000)}${num('seuil', 'Cagnotte du vote, en mises par joueur', s, 2, 12)}${num('cheatTime', 'Secondes pour tricher', s, 10, 90)}${time}${num('max', 'Joueurs maximum', s, 4, TABLES[game].max)}</div><div class="checks">${chk('h17', 'Le croupier tire à 17 souple', s)}${chk('surr', 'Abandon autorisé', s)}</div><p class="note">Un seul jeu de 52 cartes, rebattu toutes les deux mains. La mise maximum ne dépasse pas 10 fois la mise minimum.</p>`;
  if (game === 'ardoise') return `<div class="fields">${num('limit', 'Mise maximum, en gorgées', s, ...(s.surr ? [2, 4] : [1, 5])).replace('<input', `<input data-sips step="${s.surr ? 2 : 1}"`)}${num('every', 'Mains entre deux additions', s, 4, 12)}${num('cap', 'Gorgées au plus par addition', s, 1, 4)}${time}${max}</div><div class="checks">${chk('bar', 'Cartes du bar', s)}${chk('h17', 'Le croupier tire à 17 souple', s)}${chk('enhc', 'Pas de carte cachée', s)}${chk('surr', 'Abandon autorisé (mises de 2 ou 4)', s)}</div><p class="note">Bière, jus ou eau : chacun met ce qu’il veut dans son verre.</p>`;
  return `<div class="fields">${chips}${num('min', 'Mise minimum', s, 1, 100000)}${num('limit', 'Mise maximum', s, 1, 1000000)}${sel('pays', 'Le blackjack paie', s, { 1.5: '3 pour 2', 1.2: '6 pour 5' })}${num('decks', 'Jeux dans le sabot', s, 1, 8)}${time}${max}</div>${bjRules(s)}`;
}
// L'ardoise : cocher l'abandon fait passer la mise maximum à 2 ou 4, pour que la moitié tombe juste.
addEventListener('change', e => {
  if (!['surr', 'enhc'].includes(e.target.name)) return; const f = e.target.closest('form'), i = f && $('[data-sips]', f); if (!i) return;
  const two = $('[name=surr]', f).checked && !$('[name=enhc]', f).checked; i.min = two ? 2 : 1; i.max = two ? 4 : 5; i.step = two ? 2 : 1; if (two) i.value = +i.value > 2 ? 4 : 2;
});
export const readFields = f => Object.fromEntries($$('[name]', f).map(e => [e.name, e.type === 'checkbox' ? e.checked : e.type === 'number' ? +e.value : e.value]));
export function rulesText(game, s) {
  const bj = [`croupier ${s.h17 ? 'tire' : 'reste'} à 17${s.h17 ? ' souple' : ''}`, s.enhc && 'sans carte cachée', s.surr && !s.enhc && 'abandon autorisé'].filter(Boolean);
  if (game === 'quiz') return [`${TOPICS[s.topic]}`, `${s.n} questions`, `${s.time} s par question`].join(' · ');
  if (game === 'he') return [`${nf(s.chips)} jetons au départ`, `blindes ${nf(s.sb)} / ${nf(s.bb)}`, `${s.time} s pour jouer`].join(' · ');
  if (game === 'triche') return [`${HANDS} mains`, 'un seul jeu de cartes', `mises de ${nf(s.min)} à ${nf(s.limit)}`, `vote à ${nf(s.seuil)} mises par joueur`, ...bj].join(' · ');
  if (game === 'ardoise') return [s.surr ? `mises de ${s.limit > 2 ? '2 ou 4' : '2'} gorgées` : `mises de 1 à ${plural(s.limit, 'gorgée')}`, `addition toutes les ${s.every} mains`, `${plural(s.cap, 'gorgée')} au plus`, s.bar && 'cartes du bar', ...bj].filter(Boolean).join(' · ');
  return [`${nf(s.chips)} jetons au départ`, `mises de ${nf(s.min)} à ${nf(s.limit)}`, `blackjack payé ${s.pays === 1.2 ? '6 pour 5' : '3 pour 2'}`, ...bj].join(' · ');
}

// ---------- Blocs « à plusieurs » ----------
export const codeForm = () => `<form class="codeform"><label>Code de la table<input name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="8" placeholder="K7M2P" required></label><button class="btn">Rejoindre</button></form>`;
export function bindCode(root) { $$('.codeform', root).forEach(f => (f.onsubmit = e => { e.preventDefault(); const c = cleanCode(f.code.value); if (c) go('#/rejoindre/' + c); })); }
export const together = side => `<section class="together"><div><h2>À plusieurs</h2><p>${side === 'jeux' ? 'Ouvre une table, choisis les règles et les jetons de chacun, puis donne le code à tes amis.' : 'Répondez aux mêmes questions en même temps, ou jouez une table où le coach note chacun.'}</p><a class="btn" href="#/creer/${side}">Créer une table</a></div>${codeForm()}</section>`;

const POSTERS = {
  bj: { href: '#/jeux/blackjack', art: [[1, 0], [11, 1]], line: 'Bats le croupier sans dépasser 21.', facts: ['Plusieurs façons d’y jouer', '1 à 7 joueurs'], cta: 'Choisir un mode' },
  he: { art: [[13, 3], [13, 2]], line: 'Relance, bluffe, rafle le pot.', facts: ['No limit', '2 à 9 joueurs'] },
};
/** Les façons de jouer au blackjack. Un mode sans `soon` ouvre la création de sa table : son identifiant est celui de TABLES. */
const BJ_MODES = {
  bj: { name: 'Général', art: [[1, 0], [11, 1]], line: 'Le jeu de base : bats le croupier sans dépasser 21.', facts: ['Blackjack payé 3 pour 2', '1 à 7 joueurs'] },
  triche: { name: TABLES.triche.name, art: [[13, 0], [13, 0]], line: 'L’un de vous triche. Trouvez-le.', facts: ['4 à 6 joueurs', '15 mains, un vote ou deux'] },
  ardoise: { name: TABLES.ardoise.name, art: [[7, 2], [8, 3]], line: 'On mise des gorgées, et on règle plus tard.', facts: ['1 à 7 joueurs', 'Alcool ou pas, chacun son verre'] },
  pioche: { soon: true, name: 'La Pioche', art: [[12, 1], [2, 0]], line: 'On mise des cartes action, vérité et pouvoir.', facts: ['Entre amis'] },
};
const poster = (id, p) => { const tag = p.soon ? 'div' : 'a';
  return `<${tag} class="poster ${id} ${p.soon ? 'soon' : ''}" ${p.soon ? '' : `href="${p.href || '#/creer/jeux/' + id}"`}><span class="art" aria-hidden="true">${p.art.map(([r, s]) => card(r, s)).join('')}</span><h2>${p.name || TABLES[id].name}</h2><p>${p.line}</p><ul>${p.facts.map(f => `<li>${f}</li>`).join('')}</ul>${p.soon ? '<span class="soontag">Bientôt</span>' : `<span class="btn">${p.cta || 'S’asseoir'}</span>`}</${tag}>`; };
const posters = (root, list) => { $('.posters', root).innerHTML = Object.entries(list).map(([id, p]) => poster(id, p)).join(''); $$('a.poster', root).forEach(p => (p.onpointerenter = () => sound('hover'))); };
export function blackjackModes(root) {
  root.innerHTML = `<header class="gh center"><a class="quiet" href="#/jeux">Retour aux jeux</a><h1>Blackjack</h1><p>Toujours les vraies règles. Choisis ce qui se passe autour des cartes.</p></header><section class="posters modes4"></section>`;
  posters(root, BJ_MODES);
}
export function games(root) {
  root.innerHTML = `<header class="gh center"><a class="quiet" href="#/">Retour à l’entrée</a><h1>À quelle table ?</h1><p>Seul contre des bots, entre amis, ou les deux. Les jetons sont fictifs.</p></header>
    <section class="posters"></section>
    <section class="together"><div><h2>Un ami t’attend ?</h2><p>Entre le code de sa table pour t’asseoir à côté.</p></div>${codeForm()}</section>`;
  posters(root, POSTERS);
  bindCode(root);
}

// ---------- Créer ----------
const ROOMS = {
  bj: [['Grande salle', { chips: 1000, min: 10, limit: 500 }], ['Salon privé', { chips: 10000, min: 100, limit: 5000 }], ['Carré VIP', { chips: 100000, min: 1000, limit: 50000 }]],
  he: [['Grande salle', { chips: 1000, sb: 5, bb: 10 }], ['Salon privé', { chips: 10000, sb: 50, bb: 100 }], ['Carré VIP', { chips: 100000, sb: 500, bb: 1000 }]],
};
ROOMS.coach = ROOMS.bj;
ROOMS.triche = [['Grande salle', { chips: 1000, min: 10, limit: 50 }], ['Salon privé', { chips: 10000, min: 100, limit: 500 }], ['Carré VIP', { chips: 100000, min: 1000, limit: 5000 }]];
const HUMANS = { triche: 3 }; // joueurs humains nécessaires : la table s'ouvre toujours sur le salon d'attente
const stake = (g, s) => (g === 'he' ? `Blindes ${nf(s.sb)} / ${nf(s.bb)}` : `Mises de ${nf(s.min)} à ${nf(s.limit)}`);
export const levelPick = lv => `<div class="levels" role="group" aria-label="Force des bots">${Object.entries(LEVELS).map(([k, n]) => `<button type="button" data-lv="${k}" aria-pressed="${+k === lv}"><b>${n}</b><span>${LEVEL_TEXT[k]}</span></button>`).join('')}</div>`;
export const bindLevel = (root, set) => $$('[data-lv]', root).forEach(b => (b.onclick = () => { $$('[data-lv]', root).forEach(x => x.setAttribute('aria-pressed', x === b)); sound('chip'); set(+b.dataset.lv); }));
export function create(root, side, pick) {
  const list = Object.entries(TABLES).filter(([, t]) => t.side === side); let game = list.some(([id]) => id === pick) ? pick : list[0][0], bots = HUMANS[game] ? 0 : 3, lv = 2;
  const start = g => ({ ...DEFAULTS[g], ...(g === 'he' ? {} : rules()) });
  root.innerHTML = `<header class="gh">${BJ_MODES[pick] ? '<a class="quiet" href="#/jeux/blackjack">Retour aux modes du blackjack</a>' : `<a class="quiet" href="${SIDES[side][1]}">${SIDES[side][2]}</a>`}<h1></h1></header>
    <form class="create">${pick && side === 'jeux' ? '' : `<div class="opts two" role="group" aria-label="Type de table">${list.map(([id, t]) => `<button type="button" data-g="${id}" aria-pressed="${id === game}"><b>${t.name}</b><span>${t.desc}</span></button>`).join('')}</div>`}
    <section class="stakes"><h2>Quelle salle ?</h2><div class="opts" role="group" aria-label="Niveau des mises"></div></section>
    <section><h2>Tes adversaires</h2><div class="stepper"><button type="button" class="btn ghost" data-n="-1" aria-label="Un bot de moins">−</button><output aria-live="polite"></output><button type="button" class="btn ghost" data-n="1" aria-label="Un bot de plus">+</button></div>${levelPick(lv)}</section>
    <label class="pseudo">Ton nom à la table<input name="pseudo" maxlength="16" autocomplete="nickname" value="${esc(myName())}" required></label>
    <details class="allrules"><summary>Toutes les règles</summary><div class="rulesbox"></div></details>
    <p class="err" role="alert"></p><div class="actions"><button class="btn big" data-go value="now">Jouer maintenant</button><button class="btn ghost" value="lobby">Attendre des amis d’abord</button></div></form>`;
  const f = $('.create', root), box = $('.rulesbox', f), out = $('output', f);
  const count = d => { bots = Math.min(TABLES[game].max - (HUMANS[game] || 1), Math.max(0, bots + d)); out.textContent = bots ? plural(bots, 'bot') : 'Aucun bot'; $('.levels', f).hidden = !bots; };
  const draw = () => {
    $('h1', root).textContent = TABLES[game].name; $('[data-go]', f).textContent = HUMANS[game] ? 'Ouvrir la table' : 'Jouer maintenant'; $('[value=lobby]', f).hidden = !!HUMANS[game]; box.innerHTML = fields(game, start(game)); $('.stakes', f).hidden = !ROOMS[game]; count(0);
    $('.stakes .opts', f).innerHTML = (ROOMS[game] || []).map(([n, s], i) => `<button type="button" data-room="${i}" aria-pressed="${!i}"><b>${n}</b><span>${stake(game, s)}, ${nf(s.chips)} jetons</span></button>`).join('');
    $$('[data-room]', f).forEach(b => (b.onclick = () => { $$('[data-room]', f).forEach(x => x.setAttribute('aria-pressed', x === b)); for (const [k, v] of Object.entries(ROOMS[game][b.dataset.room][1])) $(`[name=${k}]`, box).value = v; sound('chips'); }));
  };
  box.oninput = () => $$('[data-room]', f).forEach(b => b.setAttribute('aria-pressed', Object.entries(ROOMS[game][b.dataset.room][1]).every(([k, v]) => +$(`[name=${k}]`, box).value === v)));
  $$('[data-n]', f).forEach(b => (b.onclick = () => { count(+b.dataset.n); sound('chip'); })); bindLevel(f, v => (lv = v));
  $$('[data-g]', f).forEach(b => (b.onclick = () => { game = b.dataset.g; $$('[data-g]', f).forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); })); draw();
  f.addEventListener('invalid', () => { if (!f.pseudo.validity.valid) return; $('.allrules', f).open = true; }, true); // un champ replié ne peut pas afficher son erreur
  f.onsubmit = async e => { e.preventDefault(); const now = e.submitter?.value !== 'lobby' && !HUMANS[game]; if (now && game === 'he' && !bots) { $('.err', f).textContent = 'Au hold’em, il faut au moins un adversaire : ajoute un bot, ou attends tes amis.'; return; }
    await enter(f, () => net.call('create', { game, name: f.pseudo.value, settings: readFields(box), bots, level: lv, start: now })); };
}
async function enter(f, call) {
  const b = $('[data-go]', f), err = $('.err', f); b.disabled = true; err.textContent = '';
  try { const r = await call(); sessionStorage.setItem('casin:pseudo', r.name); seats.save(r.code, r.token, r.name, !store.guest); go('#/salon/' + r.code); }
  catch (e) { err.textContent = e.message; b.disabled = false; }
}

// ---------- Rejoindre : le code, puis le pseudo ----------
export function join(root, code) {
  let gone = false;
  if (!code) {
    root.innerHTML = `<section class="joinbox"><h1>Rejoindre une table</h1><p class="note">Demande le code à la personne qui a ouvert la table.</p>${codeForm()}</section>`;
    bindCode(root); $('input', root).focus(); return;
  }
  code = cleanCode(code); root.innerHTML = '<p class="hush">On cherche la table…</p>';
  net.call('peek', { code }).then(r => {
    if (gone) return; const t = TABLES[r.game], old = seats.old(code), full = r.players >= r.max;
    root.innerHTML = `<section class="joinbox"><p class="crumb">Table ${esc(r.code)}</p><h1>Quel est ton pseudo ?</h1><p class="note">${t.name}, ouverte par ${esc(r.host || 'un joueur')}. ${r.players} sur ${r.max} joueurs${r.bots ? `, ${plural(r.bots, 'bot')}` : ''}${r.started ? ', partie en cours' : ''}.</p>
      ${r.locked || full ? `<p class="err">${full ? 'Cette table est complète.' : 'L’administrateur a fermé la table aux nouveaux joueurs.'}</p>` : `<form class="pseudoform"><label>Pseudo<input name="pseudo" maxlength="16" autocomplete="nickname" value="${esc(myName())}" required></label><p class="err" role="alert"></p><button class="btn" data-go>S’asseoir</button></form>`}
      <div class="actions">${old ? `<button class="btn ghost" data-old>Reprendre ma place : ${esc(old.name)}</button>` : ''}<a class="btn ghost" href="#/rejoindre">Autre code</a></div></section>`;
    const f = $('.pseudoform', root); if (f) { f.pseudo.focus(); f.pseudo.select(); f.onsubmit = e => { e.preventDefault(); enter(f, () => net.call('join', { code, name: f.pseudo.value })); }; }
    $('[data-old]', root)?.addEventListener('click', () => { seats.save(code, old.token, old.name, !store.guest); go('#/salon/' + code); });
  }).catch(e => {
    if (gone) return; root.innerHTML = `<section class="joinbox"><h1>Table introuvable</h1><p class="note">${esc(e.message)}</p>${codeForm()}</section>`; bindCode(root); $('input', root).value = code;
  });
  return () => { gone = true; };
}
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); }
  catch { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); if (!ok) return toast(esc(text), 8000); } // hors https
  toast('Lien copié.', 1800);
}
