import { $, esc, meter, nf, plural, signed, toast } from '../util.js';
import { store, rules, Session } from '../store.js';
import { bj, strategyTable, LETTER } from '../games/blackjack.js';
import { gameOf, plan } from '../games/index.js';
import { TABLES } from '../engine/tables.js';
import { bilans } from '../bilans.js';
import { seats } from '../net.js';

const NAME = r => (r.game === 'libre' ? 'Table libre' : TABLES[r.game]?.name || 'Table');
/** Erreurs à retravailler. Une case dont la réponse diffère avec tes propres règles t'apprendrait le contraire : on l'écarte. */
export function toTrain(r) {
  const mine = rules(), ids = [...new Set((r?.errors || []).map(e => e.item).filter(id => id && gameOf(id)))];
  const same = id => !/^bj:[hsp]:/.test(id) || bj.solveCell(id, mine) === bj.solveCell(id, bj.cleanRules(r.rules));
  return { ids: ids.filter(same), other: ids.filter(id => !same(id)).length };
}
export const errorQueue = code => { const { ids } = toTrain(bilans.get(code)); return ids.length ? plan(ids.slice(0, 15), Math.min(15, Math.max(8, ids.length))) : null; };

function headline(r) {
  if (!bilans.worth(r)) return ['Tu te lèves déjà ?', 'Aucune main jouée, donc rien à raconter.'];
  if (!r.dec) return [r.net > 0 ? 'Tu repars gagnant' : 'Merci d’être passé', 'Aucune de tes décisions n’a de réponse dans le tableau d’entraînement.'];
  const acc = r.good / r.dec;
  if (r.game === 'quiz') return [acc >= 0.8 ? 'Solide' : acc >= 0.5 ? 'Ça rentre' : 'Partie difficile, donc utile', ''];
  if (r.game === 'ardoise') return acc >= 0.9 ? ['Bien joué', 'Tes choix suivent presque toujours le tableau.'] : ['Il y a de quoi progresser', 'Mieux jouer, c’est garder une ardoise plus courte.'];
  if (acc >= 0.9) return r.net >= 0 ? ['Bien joué, bien payé', 'Tes choix suivent presque toujours le tableau.'] : ['Bien joué, mal tombé', 'Tes choix étaient bons. C’est la chance qui a manqué, pas la méthode.'];
  return r.net > 0 ? ['La chance t’a couvert', 'Tu repars avec des jetons malgré ' + (r.dec - r.good > 1 ? 'plusieurs erreurs. Sur la durée, elles se paient.' : 'une erreur. Sur la durée, ça se paie.')] : ['Il y a de quoi progresser', 'Une partie de ces pertes vient de tes choix, pas seulement des cartes.'];
}
function cells(r) {
  const R = bj.cleanRules(r.rules), used = ['h', 's', 'p'].filter(k => Object.keys(r.cells).some(id => id.startsWith(`bj:${k}:`))); if (!used.length) return '';
  const cell = (id, mv) => { const c = r.cells[id]; if (!c) return `<td class="un">${LETTER[mv]}</td>`; const bad = c[0] - c[1]; return `<td class="${bad ? 'ko' : 'ok'}"><span title="${gameOf(id).itemName(id)} : ${bj.MOVES[mv].toLowerCase()}. ${c[1]} sur ${c[0]} justes.">${bad ? '✗' : '✓'}<span class="sr">${bad ? 'erreur' : 'juste'}</span></span></td>`; };
  return `<ul class="legend"><li><b class="ok">✓</b>toujours bien joué</li><li><b class="ko">✗</b>au moins une erreur</li><li><b class="un">T</b>pas rencontré, avec le bon coup : ${Object.entries(bj.MOVES).map(([m, n]) => `${LETTER[m]} ${n.toLowerCase()}`).join(', ')}</li></ul>
    <div class="maps played">${used.map(k => `<div><h3>${{ h: 'Mains dures', s: 'Mains souples', p: 'Paires' }[k]}</h3>${strategyTable(k, bj.ROWS[k], R, cell)}</div>`).join('')}</div>`;
}
const GROUPS = { pf: 'Entrer le premier dans un coup', odds: 'Suivre ou passer avec un tirage' };
const groups = r => `${Object.keys(r.groups).length ? `<ul class="recall">${Object.entries(r.groups).map(([k, [n, ok]]) => `<li><b>${GROUPS[k]}</b><span>${ok} sur ${n} ${meter(ok / n, `${ok} sur ${n}`)}</span></li>`).join('')}</ul>` : ''}<p class="note">Au hold’em, seules ces deux situations ont une réponse dans l’entraînement : entrer le premier dans un coup, et suivre ou passer avec un tirage. Le reste dépend trop des adversaires pour être noté.</p>`;
const times = e => (e.n > 1 ? `, ${e.n} fois` : '');

/** Bilan affiché à toute sortie de table. */
export function bilan(root, code) {
  const r = bilans.get(code); if (!r) { location.hash = '#/jeux'; return; }
  const quiz = r.game === 'quiz', solo = r.game === 'libre', slate = r.game === 'ardoise', bjLike = ['bj', 'coach', 'libre', 'triche', 'ardoise'].includes(r.game), [title, sub] = headline(r), bad = r.dec - r.good, min = Math.max(1, Math.round((r.until - r.since) / 6e4));
  const { ids, other } = toTrain(r), held = !!seats.get(code), side = solo ? 'entrainement' : TABLES[r.game]?.side || 'jeux';
  const fact = (t, v, cls = '') => `<div><dt>${t}</dt><dd class="${cls}">${v}</dd></div>`;
  root.innerHTML = `<section class="bilan"><header class="gh"><p class="crumb">Ton bilan · ${NAME(r)}${solo ? '' : ` ${esc(code)}`} · ${plural(min, 'minute')}</p><h1 tabindex="-1">${title}</h1>${r.why ? `<p><b>${esc(r.why)}</b></p>` : ''}${sub ? `<p>${sub}</p>` : ''}</header>
    ${held ? '<p class="note held">Ta place est encore gardée à cette table.</p>' : ''}
    ${bilans.worth(r) ? `<dl class="facts big">${quiz ? fact('Questions', nf(r.dec)) + fact('Réponses justes', nf(r.good)) : fact('Mains jouées', nf(r.hands)) + fact('Mains gagnées', `${nf(r.won)}${r.hands ? ` <small>${Math.round(r.won / r.hands * 100)} %</small>` : ''}`) + (slate ? fact('Gorgées réglées', nf(r.paid || 0)) + fact('Gorgées envoyées', nf(r.sent || 0)) : fact('Jetons', signed(r.net, 2), r.net > 0 ? 'up' : r.net < 0 ? 'down' : '') + fact('Meilleur coup', r.top ? signed(r.top, 2) : 'aucun'))}${r.dec ? fact('Bons choix', Math.round(r.good / r.dec * 100) + ' %') : ''}</dl>` : ''}
    <div class="actions">${ids.length ? `<a class="btn" href="#/bilan/${code}/entrainement">M’entraîner sur ${ids.length > 1 ? `mes ${ids.length} erreurs` : 'mon erreur'}</a>${r.fed ? '' : `<button class="btn ghost" data-keep ${r.kept ? 'disabled' : ''}>${r.kept ? 'Dans tes révisions' : 'Ajouter à mes révisions'}</button>`}` : ''}${held ? `<a class="btn ${ids.length ? 'ghost' : ''}" href="#/salon/${code}">Reprendre ma place</a>` : `<a class="btn ${ids.length ? 'ghost' : ''}" href="${solo ? '#/table' : `#/creer/${side}/${r.game}`}">Nouvelle partie</a>`}<a class="btn ghost" href="#/${side}">${side === 'jeux' ? 'Retour aux jeux' : 'Retour à l’entraînement'}</a></div>
    ${ids.length && r.fed ? '<p class="note">Ces réponses comptent déjà dans tes révisions.</p>' : ''}${other ? `<p class="note">${plural(other, 'erreur')} hors entraînement : avec les règles choisies dans ton entraînement, le bon coup y est différent.</p>` : ''}
    ${r.dec ? `<section><h2>Tes décisions, selon le tableau</h2><p class="score"><b class="up">${plural(r.good, 'bon choix', 'bons choix')}</b> <b class="down">${plural(bad, 'erreur')}</b></p>
      ${!quiz && r.cost >= 0.5 ? `<p>Ces erreurs te coûtent en moyenne ${plural(Math.round(r.cost), slate ? 'gorgée' : 'jeton')}, quelle qu’ait été ta chance.</p>` : ''}${r.late ? `<p class="note">${plural(r.late, 'coup joué', 'coups joués')} à ta place, faute de temps : non comptés.</p>` : ''}${bjLike ? cells(r) : r.game === 'he' ? groups(r) : ''}</section>` : r.game === 'he' && r.hands ? `<section>${groups(r)}</section>` : ''}
    ${r.cut ? `<p class="note">Tu t’es levé en pleine main : ${slate ? 'elle compte comme perdue' : `ta mise de ${nf(r.cut, 2)} est perdue`}.</p>` : ''}
    ${r.errors.length ? `<section><h2>À corriger</h2><ul class="recall errs">${r.errors.map(e => `<li><div><b>${e.title}</b><p>${e.memo}</p></div><span>${e.did ? `Joué : ${e.did.toLowerCase()}${times(e)}. Il fallait : ` : 'Réponse : '}<b>${quiz ? e.best : e.best.toLowerCase()}</b>${e.cost >= 0.5 ? `<small>coûte ${nf(e.cost, 1)} ${slate ? 'gorgée' : 'jetons'} en moyenne</small>` : ''}</span></li>`).join('')}</ul></section>` : ''}
    ${r.goods.length ? `<details class="goods"><summary>Tes bonnes décisions</summary><ul class="recall">${r.goods.map(e => `<li><b>${e.title}</b><span>${e.did || e.best}${times(e)}</span></li>`).join('')}</ul></details>` : ''}</section>`;
  const keep = $('[data-keep]', root);
  if (keep) keep.onclick = async () => {
    keep.disabled = true; const ses = new Session(r.game === 'he' ? 'he' : 'bj', 'party', `Erreurs en partie : ${NAME(r).toLowerCase()}`);
    try {
      for (const id of ids) await ses.attempt({ item: id, answer: 'partie', correct: false, cost: null, ms: 5000 });
      await ses.finish(); r.kept = true; bilans.save(code, r); keep.textContent = 'Dans tes révisions'; toast(`<b>${plural(ids.length, 'case ajoutée', 'cases ajoutées')} à tes révisions</b><span>${store.guest ? 'En invité, elles s’effacent avec la page.' : 'Elles reviendront dans quelques minutes.'}</span>`);
    } catch { keep.disabled = false; } // l'échec est déjà signalé par la séance
  };
  $('h1', root).focus({ preventScroll: true });
}
