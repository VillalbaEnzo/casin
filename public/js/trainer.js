import { $, $$, esc, plural, sound, celebrate, nf } from './util.js';
import { center, floatText, shake, sparks } from './fx.js';
import { Session, store, BOXES } from './store.js';
import { gameOf, ctx, nextLesson, plan } from './games/index.js';

/** Déroule une leçon (diapos puis exercice) ou une séance d'entraînement. Renvoie une fonction de nettoyage. */
export function train(root, o) {
  let dead = false, onKey = null, tick = null;
  const later = (fn, ms) => setTimeout(() => !dead && fn(), ms);
  const keys = e => { if (!e.ctrlKey && !e.metaKey && !e.altKey) onKey?.(e); };
  addEventListener('keydown', keys);
  const stopTimer = () => { clearInterval(tick); tick = null; };
  const session = new Session(o.game, o.mode, o.label);
  const back = o.back || '#/entrainement';

  // ---------- Cours ----------
  function slides(i = 0) {
    const S = o.lesson.slides, last = i === S.length - 1;
    root.innerHTML = `<article class="lesson"><div class="bar"><a class="quiet" href="${back}">Quitter</a><span class="dots" aria-label="Étape ${i + 1} sur ${S.length}">${S.map((_, j) => `<i class="${j <= i ? 'on' : ''}"></i>`).join('')}</span></div>
      <p class="crumb">${esc(o.lesson.title)}</p><h1 tabindex="-1">${S[i][0]}</h1><div class="prose">${S[i][1]}</div>
      <div class="actions">${i ? '<button class="btn ghost" data-prev>Retour</button>' : ''}<button class="btn" data-next>${last ? `S’exercer : ${plural(o.queue.length, 'question')}` : 'Continuer'}</button></div></article>`;
    const next = () => (last ? start() : slides(i + 1));
    $('[data-next]', root).onclick = next; $('[data-prev]', root)?.addEventListener('click', () => slides(i - 1));
    onKey = e => { if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft' && i) slides(i - 1); };
    $('h1', root).focus({ preventScroll: true }); scrollTo(0, 0);
  }

  // ---------- Exercice ----------
  let queue, base, pos, combo, best, missed, firstOk;
  function start() { queue = o.queue.map(item => ({ item, tries: 0 })); base = queue.length; pos = 0; combo = 0; best = 0; missed = new Map(); firstOk = 0; question(); }

  function question() {
    const slot = queue[pos], q = gameOf(slot.item).ask(slot.item, ctx());
    let done = false, t0 = performance.now(), held = 0;
    const num = `<form class="number"><button type="button" class="btn ghost" data-step="-1" aria-label="Moins un">−</button><input type="number" inputmode="numeric" step="1" aria-label="Ta réponse" autocomplete="off" required><button type="button" class="btn ghost" data-step="1" aria-label="Plus un">+</button><button class="btn" type="submit">Valider</button></form>`;
    const hold = `<div class="holds">${(q.hand || []).map((c, i) => `<button class="hold" data-i="${i}" aria-pressed="false">${q.showCard(c)}<span>Garder</span><kbd>${i + 1}</kbd></button>`).join('')}</div>`;
    root.innerHTML = `<section class="trainer"><div class="bar"><a class="quiet" href="${back}">Quitter</a>
        <span class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="${queue.length}" aria-valuenow="${pos}" aria-label="Avancement"><i style="width:${pos / queue.length * 100}%"></i></span>
        <span class="count">${pos + 1} / ${queue.length}</span><span class="combo ${combo >= 3 ? 'on' : ''}">${combo >= 3 ? `${combo} de suite` : ''}</span></div>
      <div class="felt">${slot.tries ? '<p class="again">Deuxième passage</p>' : ''}<div class="stage">${q.kind === 'hold' ? hold : q.scene}</div>${o.timer ? '<div class="timer"><i></i></div>' : ''}</div>
      <h1 class="ask" tabindex="-1">${q.prompt}</h1>
      <div class="answers ${q.stack ? 'stack' : ''}">${q.kind === 'number' ? num : q.kind === 'hold' ? '<button class="btn wide" data-ok>Tout jeter</button>' : q.options.map(a => `<button class="ans ${a.cls || ''}" data-a="${a.id}" ${a.disabled ? 'disabled' : ''}>${a.cls ? '' : ''}<span>${a.label}</span><kbd>${a.key}</kbd></button>`).join('')}</div>
      <div class="after" aria-live="polite"></div></section>`;

    const answer = a => {
      if (done) return; done = true; stopTimer();
      const ms = Math.round(performance.now() - t0), ok = a != null && q.ok(a), first = !slot.tries;
      sound(ok ? 'ok' : 'bad'); if (ok) { const f = center($('.felt', root)); sparks(f.x, f.y, Math.min(60, 14 + combo * 4)); if (combo > 0 && (combo + 1) % 5 === 0) floatText(f.x, f.y, `${combo + 1} de suite`, 'gold'); } else shake($('.felt', root));
      combo = ok ? combo + 1 : 0; best = Math.max(best, combo);
      if (first && ok) firstOk++;
      if (!ok) {
        missed.set(q.item, q);
        if (slot.tries < 2) queue.splice(Math.min(queue.length, pos + 3), 0, { item: slot.item, tries: slot.tries + 1 });
      }
      const send = session.attempt({ item: q.item, answer: a ?? 'temps', correct: ok, cost: q.cost(a), ms });
      $$('.answers button, .answers input, .hold', root).forEach(b => (b.disabled = true));
      $$('.ans', root).forEach(b => { const id = b.dataset.a; if (q.ok(id)) b.classList.add('good'); else if (id === a) b.classList.add('wrong'); else b.classList.add('dim'); });
      if (q.kind === 'number' || q.kind === 'hold') $('.answers', root).hidden = true;
      $('.after', root).innerHTML = `<div class="verdict ${ok ? 'ok' : 'ko'}"><h2>${ok ? 'Juste' : a == null ? 'Temps écoulé' : 'Raté'}${ok ? '' : ` : <span>${q.right}</span>`}</h2><p class="gain"></p>
        <div class="why">${q.explain(a)}</div>${ok ? '' : `<p class="memo">${q.memo}</p>`}
        <div class="actions"><button class="btn" data-next>${pos + 1 < queue.length ? 'Suite' : 'Voir le bilan'} <kbd>Entrée</kbd></button></div></div>`;
      send.then(r => { const g = $('.gain', root); if (g && done) g.textContent = `+${r.gain} XP · ${BOXES[r.item.box].toLowerCase()}`; }).catch(() => {});
      const next = () => { pos++; pos < queue.length ? question() : finish(); };
      const nb = $('[data-next]', root); nb.onclick = next; nb.focus({ preventScroll: true });
      if (nb.getBoundingClientRect().bottom > innerHeight) $('.verdict', root).scrollIntoView({ block: 'end', behavior: 'smooth' });
      onKey = null;
    };

    onKey = null;
    if (q.kind === 'number') {
      const f = $('.number', root), inp = $('input', f);
      $$('[data-step]', f).forEach(b => (b.onclick = () => { inp.value = (+inp.value || 0) + +b.dataset.step; }));
      f.onsubmit = e => { e.preventDefault(); if (inp.value !== '') answer(inp.value); };
      if (q.flash) flash(q.flash, () => { t0 = performance.now(); f.hidden = false; inp.focus(); }); else inp.focus();
      f.hidden = !!q.flash;
    } else if (q.kind === 'hold') {
      const hs = $$('.hold', root), ok = $('[data-ok]', root);
      const flip = i => { held ^= 1 << i; hs[i].setAttribute('aria-pressed', !!(held >> i & 1)); const n = hs.filter((_, j) => held >> j & 1).length; ok.textContent = n ? `Garder ${plural(n, 'carte')}` : 'Tout jeter'; };
      hs.forEach((b, i) => (b.onclick = () => flip(i))); ok.onclick = () => answer(held);
      onKey = e => { if (/^[1-5]$/.test(e.key)) flip(+e.key - 1); else if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON' && document.activeElement?.tagName !== 'A') answer(held); };
    } else {
      $$('.ans', root).forEach(b => (b.onclick = () => answer(b.dataset.a)));
      onKey = e => { const a = q.options.find(x => x.key.toLowerCase() === e.key.toLowerCase() && !x.disabled); if (a) { e.preventDefault(); answer(a.id); } };
    }
    if (q.kind !== 'number') $('h1', root).focus({ preventScroll: true });
    scrollTo(0, 0);
    if (o.timer) {
      const bar = $('.timer i', root);
      tick = setInterval(() => { const left = 1 - (performance.now() - t0) / 1000 / o.timer; bar.style.width = Math.max(0, left * 100) + '%'; if (left <= 0) answer(null); }, 60);
    }
  }
  function flash({ cards, ms }, ready) {
    const st = $('.stage', root), h = $('h1', root), ask = h.textContent; let i = 0;
    h.textContent = 'Garde le compte en tête…';
    const step = () => {
      if (!st.isConnected) return;
      if (i === cards.length) { st.innerHTML = '<p class="hush">Terminé.</p>'; h.textContent = ask; return ready(); }
      st.innerHTML = `<div class="cards">${cards[i++]}</div><p class="hush">${i} / ${cards.length}</p>`; later(step, ms);
    };
    st.innerHTML = '<p class="hush">Prêt ?</p>'; later(step, 900);
  }

  // ---------- Bilan ----------
  async function finish() {
    onKey = null;
    const score = Math.round(firstOk / base * 100), pass = o.lesson?.pass || 80, passed = o.lesson && score >= pass, had = o.lesson && store.lessons.get(o.lesson.id)?.passed;
    root.innerHTML = '<p class="hush">On compte les jetons…</p>';
    try { await session.finish(o.lesson ? { lesson: o.lesson.id, score, pass } : {}); } catch { /* déjà signalé pendant la séance */ }
    if (dead) return;
    const g = gameOf(queue[0].item), next = o.lesson && nextLesson(g), m = [...missed.values()];
    if (passed && !had || score === 100 && base >= 10) celebrate();
    const head = o.lesson ? (passed ? 'Leçon validée' : `Encore un passage : il faut ${pass} %`) : score === 100 ? 'Sans faute' : score >= 80 ? 'Solide' : score >= 50 ? 'Ça rentre' : 'Séance difficile, donc utile';
    root.innerHTML = `<section class="result"><p class="crumb">${esc(o.label)}</p><h1 tabindex="-1">${head}</h1>
      <dl class="facts big"><div><dt>Du premier coup</dt><dd>${firstOk} / ${base}</dd></div><div><dt>Meilleure série</dt><dd>${best}</dd></div><div><dt>XP gagnés</dt><dd>${nf(session.xp)}</dd></div></dl>
      ${m.length ? `<h2>À retenir</h2><ul class="recall">${m.slice(0, 6).map(q => `<li><b>${q.title}</b><span>${q.memo}</span></li>`).join('')}</ul><p class="note">${m.length === 1 ? 'Cette question reviendra' : 'Ces questions reviendront'} dans ta prochaine séance.</p>` : '<p class="note">Rien à corriger. Ces questions reviendront dans quelques jours, juste avant que tu les oublies.</p>'}
      <div class="actions">${o.lesson && passed && next ? `<a class="btn" href="#/lecon/${next.id}">Leçon suivante : ${esc(next.title)}</a>` : `<button class="btn" data-again>${o.lesson ? 'Refaire l’exercice' : 'Nouvelle séance'}</button>`}<a class="btn ghost" href="${back}">Terminer</a></div></section>`;
    $('[data-again]', root)?.addEventListener('click', () => { if (o.replay) o.queue = o.replay(); train.current = null; root.dispatchEvent(new CustomEvent('again', { detail: o })); });
    $('h1', root).focus({ preventScroll: true }); scrollTo(0, 0);
  }
  if (o.lesson && !o.skipSlides) slides(); else start();
  return () => { dead = true; stopTimer(); removeEventListener('keydown', keys); };
}
/** Lance une séance et gère « recommencer » en repartant proprement. */
export function runTraining(root, o) {
  let clean = train(root, o);
  const again = e => { clean(); clean = train(root, { ...e.detail, skipSlides: true }); };
  root.addEventListener('again', again);
  return () => { root.removeEventListener('again', again); clean(); };
}
export { plan };
