import { $, esc, nf, shuffle, sound, toast } from './util.js';
import { store, load, bus, level, dueItems, saveSettings } from './store.js';
import { GAMES, ctx, plan } from './games/index.js';
import { runTraining } from './trainer.js';
import { training, game, profile } from './views/pages.js';
import { home, after } from './views/home.js';
import { clearFx } from './fx.js';
import { table, grid, simulator } from './views/play.js';
import { games, blackjackModes, create, join } from './views/tables.js';
import { room } from './views/room.js';
import { bilan, errorQueue } from './views/bilan.js';

const root = $('#main'); let clean = null;
const daily = () => { const due = dueItems().filter(i => !i.id.startsWith('bj:why')).map(i => i.id); return due.length ? plan(due.slice(0, 40), Math.min(15, due.length)) : null; };
const weak = () => { const w = [...store.items.values()].filter(i => i.seen > 1 && i.box <= 2 && i.correct < i.seen).map(i => i.id); return w.length ? plan(w, Math.min(15, Math.max(8, w.length))) : null; };

const routes = [
  [/^\/$/, () => home(root)], [/^\/entrainement$/, () => training(root)],
  [/^\/jeu\/(\w+)$/, id => game(root, id)],
  [/^\/lecon\/(\w+):(\w+)$/, (g, l) => {
    const gm = GAMES.find(x => x.id === g), lesson = gm?.lessons(ctx()).find(x => x.id === `${g}:${l}`); if (!lesson) return go('#/entrainement');
    const mk = () => plan(lesson.pool, lesson.n, { fresh: 1 });
    return runTraining(root, { game: g, mode: 'lesson', label: lesson.title, lesson, queue: mk(), replay: mk, back: '#/jeu/' + g });
  }],
  [/^\/entrainement\/(\w+)\/(\w+)$/, (g, m) => {
    const gm = GAMES.find(x => x.id === g), mode = gm?.modes.find(x => x.id === m); if (!mode) return go('#/entrainement');
    const mk = () => plan((mode.pool || gm.items)(ctx()), mode.n);
    return runTraining(root, { game: g, mode: m, label: `${gm.name} : ${mode.name.toLowerCase()}`, queue: mk(), replay: mk, timer: mode.timer, back: '#/jeu/' + g });
  }],
  [/^\/seance(\/faibles)?$/, w => {
    const mk = () => (w ? weak() : daily()) || shuffle(plan(GAMES[0].items(), 10)), queue = mk();
    return runTraining(root, { game: 'mix', mode: w ? 'weak' : 'daily', label: w ? 'Points faibles' : 'Révision du jour', queue, replay: mk, back: '#/entrainement' });
  }],
  [/^\/bilan\/(\w+)$/, c => bilan(root, c)],
  [/^\/bilan\/(\w+)\/entrainement$/, c => {
    const mk = () => errorQueue(c), queue = mk(); if (!queue) return go('#/bilan/' + c);
    return runTraining(root, { game: 'mix', mode: 'errors', label: 'Tes erreurs en partie', queue, replay: mk, back: '#/bilan/' + c });
  }],
  [/^\/table$/, () => table(root)], [/^\/grille$/, () => grid(root)], [/^\/martingale$/, () => simulator(root)], [/^\/profil$/, () => {
    // La séance qu'on vient de quitter se clôt juste après l'affichage : la page se met alors à jour.
    const last = () => store.sessions[0] && [store.sessions[0].id, store.sessions[0].total].join(); let seen = last(); profile(root);
    const fresh = () => { if (store.user && last() !== seen) { seen = last(); profile(root); } };
    bus.addEventListener('change', fresh); return () => bus.removeEventListener('change', fresh);
  }],
  [/^\/jeux$/, () => games(root)], [/^\/jeux\/blackjack$/, () => blackjackModes(root)], [/^\/creer\/(jeux|entrainement)(?:\/(\w+))?$/, (s, g) => create(root, s, g)],
  [/^\/rejoindre(?:\/(\w+))?$/, c => join(root, c)], [/^\/salon\/(\w+)$/, c => room(root, c)],
];
const go = h => { location.hash = h; };
function route() {
  const stop = clean?.(), path = location.hash.slice(1) || '/'; clean = null; clearFx();
  if (stop && stop !== path && store.user) return go('#' + stop); // quitter une table passe toujours par le bilan
  if (!store.user && path !== '/') { after.set(path); return go('#/'); } // d'abord l'entrée : Google ou invité
  const hit = routes.map(([re, fn]) => [path.match(re), fn]).find(([m]) => m);
  if (!hit) return go('#/');
  document.body.dataset.page = path.split('/')[1] || 'accueil';
  clean = hit[1](...hit[0].slice(1)) || null;
  root.classList.remove('enter'); void root.offsetWidth; root.classList.add('enter');
  document.title = ($('h1', root)?.textContent || 'Casin') + ' | Casin';
  chrome(); scrollTo(0, 0);
}
function chrome() {
  const u = store.user, p = location.hash.slice(1) || '/', side = /^\/(jeux|rejoindre|creer\/jeux)/.test(p) ? 'jeux' : /^\/($|salon|profil|bilan)/.test(p) ? '' : 'entrainement', cur = h => (side === h ? 'aria-current="page"' : '');
  $('#top').innerHTML = `<a class="logo" href="#/">Casin</a>${u ? `<nav aria-label="Principale"><a href="#/jeux" ${cur('jeux')}>Jouer</a><a href="#/entrainement" ${cur('entrainement')}>S’entraîner</a></nav><button class="mute" data-mute aria-pressed="${!sound.on}">${sound.on ? 'Son activé' : 'Son coupé'}</button><a class="me" href="#/profil">${store.guest ? '' : `<span>${esc(u.name)}</span>`}${store.guest ? '<b>Invité</b><small>non sauvegardé</small>' : `<b>Niv. ${level(u.xp).n}</b><small>${nf(u.xp)} XP</small>`}</a>` : ''}`;
  const mute = $('[data-mute]'); if (mute) mute.onclick = () => saveSettings({ sound: !sound.on }).then(() => sound('chips')).catch(e => toast(esc(e.message)));
  $('#foot').innerHTML = `<p>Casin ne fait jamais jouer d’argent réel. Bien jouer réduit la perte moyenne, sans rendre un jeu de casino gagnant.</p><p>Réservé aux adultes. Si le jeu prend trop de place : Joueurs Info Service, <a href="tel:+33974751313">09 74 75 13 13</a> (appel non surtaxé, 7 j/7).</p>`;
}
bus.addEventListener('change', chrome);
document.addEventListener('click', e => { const b = e.target.closest('.btn,.seg button,.opts button,#top a,.tables a,.path a,.modes a'); if (b && !b.disabled && !b.dataset.quiet) sound('click'); }, true);
// Typographie française : espaces insécables avant ? ! : ; % » et dans les milliers.
const typo = n => {
  if (n.nodeType === 3) { const t = n.data.replace(/ (?=[?!:;%»€])/g, '\u00a0').replace(/« /g, '«\u00a0').replace(/(\d) (?=\d{3}\b)/g, '$1\u00a0'); if (t !== n.data) n.data = t; } else n.childNodes.forEach(typo);
};
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(typo))).observe(document.body, { childList: true, subtree: true });
addEventListener('hashchange', route);
const AUTH = { ok: 'Connecté avec Google.', annule: 'Connexion Google annulée.', echec: 'La connexion Google a échoué. Réessaie.', dejalie: 'Ton compte est déjà lié à un autre compte Google.' };
try {
  await load(); const r = new URLSearchParams(location.search).get('auth');
  if (r) { history.replaceState(null, '', location.pathname + '#' + (store.user && after.take() || '/')); if (Object.hasOwn(AUTH, r)) toast(AUTH[r]); }
  route();
} catch (e) { root.innerHTML = `<section class="result"><h1>Impossible d’ouvrir la salle</h1><p>${esc(e.message)}</p><div class="actions"><button class="btn" id="retry">Réessayer</button></div></section>`; $('#retry').onclick = () => location.reload(); }
