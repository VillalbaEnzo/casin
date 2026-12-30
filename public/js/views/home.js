import { $, $$, esc, nf, toast, calm, sound, card } from '../util.js';
import { store, api, apply, dueItems, enterGuest } from '../store.js';
import { sparks, center } from '../fx.js';

const G = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
export const after = { // page demandée avant la connexion, retrouvée au retour de Google
  set: p => sessionStorage.setItem('casin:apres', p), peek: () => sessionStorage.getItem('casin:apres'),
  take() { const p = this.peek(); sessionStorage.removeItem('casin:apres'); return p; },
};
function login() {
  const w = store.waiting, code = after.peek()?.match(/^\/rejoindre\/(\w+)/)?.[1];
  const google = store.google ? `<a class="btn google" href="/api/auth/google">${G}Continuer avec Google</a>` : store.dev ? '<button class="btn" data-dev>Entrer avec le compte de test</button>' : '';
  const why = google ? '' : store.googleAt ? `Pour sauvegarder avec Google, ouvre le site depuis <a href="${esc(store.googleAt)}">${esc(store.googleAt)}</a>.` : 'La connexion Google n’est pas encore disponible ici.';
  const save = w ? `Avec Google, tu retrouves ta progression (${esc(w.name)}, ${nf(w.xp)} XP).` : google ? 'Avec un compte, ta progression est sauvegardée.' : '';
  const note = store.guest ? 'Tu joues en invité : tout s’efface à la fermeture ou au rechargement de la page.' : 'En invité, rien n’est sauvegardé.';
  return `<div class="signin">${code && !store.guest ? `<p>Une place t’attend à la table ${esc(code)}.</p>` : ''}<div class="ways">${google}${store.guest ? '' : '<button class="btn ghost" data-guest>Jouer en invité</button>'}</div><p>${[note, save, why].filter(Boolean).join(' ')}</p></div>`;
}

export function home(root) {
  const u = store.user, due = u ? dueItems().filter(i => !i.id.startsWith('bj:why')).length : 0;
  root.innerHTML = `<section class="entrance"><div class="scene3d" aria-hidden="true"></div>
    <div class="sign bulbs"><h1 tabindex="-1">Casin</h1><p>${store.guest ? 'Bonsoir, on s’installe ?' : u ? `Bonsoir ${esc(u.name)}, on s’installe ?` : 'La salle est ouverte'}</p></div>
    <nav class="doors" aria-label="Que veux-tu faire ?">
      <a class="door play" href="#/jeux"><span class="art" aria-hidden="true">${card(1, 0, 'still')}${card(13, 1, 'still')}</span><span class="txt"><b>Jouer</b><span>Blackjack et hold’em, avec des amis ou contre des bots.</span></span></a>
      <a class="door train" href="#/entrainement"><span class="art" aria-hidden="true"><i class="disc" style="--c:var(--red)"></i><i class="disc" style="--c:#1f8a55"></i><i class="disc" style="--c:#d9a441"></i></span><span class="txt"><b>S’entraîner</b><span>${due ? `${nf(due)} questions à revoir, leçons et coach.` : 'Leçons, exercices et un coach qui explique tout.'}</span></span></a>
    </nav>${u && !store.guest ? '' : login()}</section>`;
  $$('.door', root).forEach(d => {
    d.onpointerenter = () => sound('hover');
    d.onpointermove = e => { if (calm.matches || e.pointerType === 'touch') return; const r = d.getBoundingClientRect(); d.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 12 + 'deg'); d.style.setProperty('--rx', -((e.clientY - r.top) / r.height - 0.5) * 12 + 'deg'); };
    d.onpointerleave = () => { d.style.removeProperty('--rx'); d.style.removeProperty('--ry'); };
    d.onclick = e => {
      if (!store.user) { after.take(); enterGuest(); } // sans compte, une porte s'ouvre en invité
      sound('door'); const c = center(d); sparks(e.clientX || c.x, e.clientY || c.y, 40);
    };
  });
  async function dev() { try { apply(await api('POST', '/auth/dev', {})); location.hash = '#' + (after.take() || '/'); if (location.hash === '#/') dispatchEvent(new Event('hashchange')); } catch (e) { toast(esc(e.message)); } }
  $('[data-guest]', root)?.addEventListener('click', () => { enterGuest(); sound('door'); location.hash = '#' + (after.take() || '/jeux'); });
  $('[data-dev]', root)?.addEventListener('click', dev);

  // Le décor 3D arrive après la page : les boutons répondent tout de suite, et sans WebGL il reste le fond peint.
  let gone = false, scene = null; const box = $('.scene3d', root);
  import('../home3d.js').then(m => (gone ? null : m.scene3d(box, { still: calm.matches }))).then(s => { if (gone) s?.stop(); else { scene = s; box.classList.add('on'); } }).catch(() => {});
  return () => { gone = true; scene?.stop(); };
}
