// L'ardoise, côté écran : bâtons à la craie, mises en verres, choix du gagnant, cartes du bar et addition.
import { $, $$, esc, nf, plural, sound } from '../util.js';
import { banner, floatText, sparks } from '../fx.js';
import { ART, GLASS, GUARD } from './ardoise-art.js';
import { BAR } from '../engine/ardoise.js';

const LAG = 1500; // la table reste visible un instant avant que le choix ne la recouvre
/** Bâtons à la craie, barrés par cinq. Au-delà de 15, le nombre suffit. */
function tally(n) {
  const w = [], full = Math.floor(n / 5), one = (k, x) => `<path d="${Array.from({ length: Math.min(4, k) }, (_, i) => `M${x + i * 5} 3l${i % 2 ? 1 : -1} 14`).join('')}${k === 5 ? `M${x - 4} 15L${x + 19} 5` : ''}"/>`;
  if (n <= 15) { for (let i = 0; i < full; i++) w.push(5); if (n % 5) w.push(n % 5); }
  const width = w.reduce((s, k) => s + (k === 5 ? 27 : k * 5 + 4), 0); let x = 5;
  return `<span class="tally"><span class="sr">Ardoise : </span>${w.length ? `<svg viewBox="0 0 ${width + 2} 20" style="width:${((width + 2) / 20).toFixed(2)}em" aria-hidden="true">${w.map(k => { const s = one(k, x); x += k === 5 ? 27 : k * 5 + 4; return s; }).join('')}</svg>` : ''}<b>${nf(n)}</b></span>`;
}

export function ardoise({ state, say, avatar, who }) {
  let shown = '', at = 0;
  const mine = () => who(state().you), sips = n => plural(n, 'gorgée');
  const glasses = n => (n > 0 ? `<span class="glasses" aria-hidden="true">${GLASS.repeat(Math.min(n, 6))}</span>` : '');
  const nameOf = (id, name) => (id === state().you ? 'toi' : esc(name));

  /** Bandeau : mon ardoise, et les mains avant l'addition. */
  function strip() {
    const S = state(), T = S.table, m = mine(), { every, cap } = S.settings, left = T.due ? 0 : T.in, top = cap + (m.credit === 2 ? 1 : 0);
    const tags = [m.guard && 'Videur : on ne peut pas te viser', m.credit === 1 && 'Crédit : prochaine addition sautée', m.quitte && 'Quitte ou double sur la prochaine main'].filter(Boolean);
    return `<div class="slatebar"><div class="slate"><small>Ton ardoise</small>${tally(m.slate)}<small>${tags.join('. ') || (m.slate > top ? `Tu n’en régleras que ${top}` : m.slate ? 'À régler à l’addition' : 'Rien à régler')}</small></div>
      <div class="slate due ${left <= 1 ? 'soon1' : ''}"><small>L’addition</small><b>${left ? `dans ${plural(left, 'main')}` : 'maintenant'}</b><span class="pips" aria-hidden="true">${Array.from({ length: every }, (_, i) => `<i class="${i < every - left ? 'on' : ''}"></i>`).join('')}</span></div></div>`;
  }
  const rules = () => `<ul class="how"><li>${GLASS}<span><b>Perdu</b>, ta mise va sur ton ardoise.</span></li><li>${GLASS}<span><b>Gagné</b>, tu l’effaces ou tu l’envoies à quelqu’un.</span></li><li>${GLASS}<span><b>Blackjack</b>, ton ardoise est effacée et tu distribues la moitié de ta mise.</span></li><li>${GLASS}<span><b>À l’addition</b>, ${sips(state().settings.cap)} au plus. Le reste est effacé.</span></li></ul>`;
  const bets = m => `<div class="sips" role="group" aria-label="Ta mise">${Array.from({ length: state().settings.limit }, (_, i) => i + 1).filter(n => !state().settings.surr || n % 2 === 0).map(n => `<button data-sip="${n}" data-f="s${n}" aria-pressed="${m.bet === n}" aria-label="Miser ${sips(n)}">${glasses(n)}<b>${n}</b></button>`).join('')}</div><p class="note">Perdu : sur ton ardoise. Gagné : tu effaces ou tu envoies.</p>${m.pass || m.bet ? '' : '<button class="btn ghost small" data-f="pass" data-pass0>Passer ce tour</button>'}`;
  const line = s => {
    if (!s) return 'Prochaine main dans un instant.'; if (!s.net) return 'Égalité, rien ne bouge'; if (s.net < 0) return `${s.hands[0].result === 'Abandon' ? 'Abandon' : 'Perdu'} : +${nf(-s.net)} sur ton ardoise`;
    return s.hands.some(h => h.result === 'Blackjack !') ? 'Blackjack !' : 'Gagné !';
  };

  // ---------- Après la main : le choix du gagnant, puis la carte du bar ----------
  const crowd = attr => state().players.filter(p => p.id !== state().you).map(p => `<button data-${attr}="${p.id}" data-f="${attr}${p.id}" ${p.guard ? 'disabled' : ''}>${avatar(p.name, p.bot)}<span>${esc(p.name)}</span>${p.guard ? '<small>Videur</small>' : tally(p.slate)}</button>`).join('');
  function over(timer) {
    const S = state(), T = S.table, m = mine(); if (!T.win && !T.bar && !T.gift) { shown = ''; return ''; }
    const c = BAR[T.bar], now = performance.now(); if (!shown) at = now; const kind = T.gift ? 'gift' : T.win ? 'win' : T.bar, first = shown !== kind; shown = kind;
    const lag = LAG - (now - at), gain = Math.min(m.slate, T.win);
    const body = T.gift ? `<h2>Blackjack ! ${T.gift > 1 ? `Distribue ${sips(T.gift)}` : 'Offre une gorgée'}</h2>${glasses(T.gift)}<p class="note">Ton ardoise est effacée.${T.gift > 1 ? ' Une gorgée par clic, à qui tu veux.' : ''}</p><div class="crowd">${crowd('pay')}</div>`
      : T.win ? `<h2>Gagné ! Que fais-tu de ${T.win > 1 ? `ces ${sips(T.win)}` : 'cette gorgée'} ?</h2>${glasses(T.win)}<div class="crowd"><button class="own" data-pay="me" data-f="payme"><span>${gain ? 'Effacer de mon ardoise' : 'Ne rien envoyer'}</span>${gain ? `<span class="wipe">${tally(m.slate)}<i>→</i>${tally(m.slate - gain)}</span>` : '<small>Ton ardoise est vide</small>'}</button>${crowd('pay')}</div>`
      : `<h2>${c.aim ? c.ask : 'Bien joué ! Une carte du bar'}</h2><div class="power barcard ${first ? '' : 'still'}">${ART[T.bar]}<b>${c.name}</b><small>${c.text}</small></div>${c.aim ? `<div class="crowd">${crowd('bar')}</div>` : ''}<div class="actions mid">${c.aim ? '' : '<button class="btn big" data-play data-f="barplay">Jouer la carte</button>'}<button class="btn ghost" data-drop data-f="bardrop">La laisser</button></div>`;
    return `<div class="over pub" style="animation-delay:${lag.toFixed(0)}ms">${body}${timer}</div>`;
  }
  const SAID = {
    efface: e => `efface ${nf(e.n)}`, envoie: (e, to) => `envoie ${nf(e.n)} à ${to}`, blackjack: () => 'fait blackjack : ardoise effacée', quitteOk: () => 'gagne son quitte ou double : ardoise effacée', quitteKo: () => 'perd son quitte ou double : ardoise doublée',
    tournee: () => 'paie sa tournée : +1 pour tous', partage: (e, to) => `partage sa note : ${nf(e.n)} pour ${to}`, pourboire: (e, to) => `laisse un pourboire de ${nf(e.n)} à ${to}`, surprise: () => 'demande l’addition !', credit: () => 'saute la prochaine addition', videur: () => 'appelle le videur', quitte: () => 'tente le quitte ou double', eau: e => `boit de l’eau et efface ${nf(e.n)}`,
  };
  /** Ce que chacun a fait depuis la fin de la main, le plus récent en premier. */
  const feed = () => { const F = state().table.feed; return F.length ? `<ul class="feed" aria-live="polite">${F.slice(-5).reverse().map(e => `<li class="${e.to === state().you ? 'hit' : ''}"><b>${e.by === state().you ? 'Toi' : esc(e.name)}</b> : ${SAID[e.do](e, nameOf(e.to, e.toName))}</li>`).join('')}</ul>` : ''; };

  // ---------- L'addition ----------
  function bill(stage, timer) {
    const S = state(), C = S.table.check, my = C.find(c => c.id === S.you), rest = C.filter(c => c !== my).sort((a, b) => b.n - a.n), m = mine();
    stage.innerHTML = `<div class="billbox"><div class="ticketbill ${shown === 'bill' ? 'still' : ''}"><h2>L’addition</h2>${my ? `<p class="mybill">${my.later ? '<b>Crédit</b><span>Tu régleras la prochaine fois</span>' : my.n ? `${glasses(my.n)}<b>${sips(my.n)}</b><span>${my.owed > my.n ? `pour toi. Les ${my.owed - my.n} autres sont effacées.` : 'pour toi'}</span>` : '<b>Rien à régler</b><span>Ton ardoise était vide</span>'}</p>` : ''}
      <ul>${rest.map(c => `<li><span>${esc(c.name)}</span><b>${c.later ? 'à crédit' : c.n ? sips(c.n) : 'rien'}</b></li>`).join('')}</ul><p class="fine">Eau, jus ou bière : chacun son verre, et personne n’est obligé.</p></div>
      <button class="btn big" data-ok data-f="ok" ${m.ready ? 'disabled' : ''}>${m.ready ? 'On attend les autres' : my?.n ? 'C’est réglé' : 'Continuer'}</button>${timer}</div>`;
    $('[data-ok]', stage).onclick = () => say('ready'); if (shown !== 'bill') { shown = 'bill'; sound('jackpot'); }
  }
  function bind(stage) {
    const on = (s, f) => $$(s, stage).forEach(b => (b.onclick = () => f(b)));
    on('[data-sip]', b => { sound('chip'); say('bet', { amount: +b.dataset.sip }); }); on('[data-pass0]', () => say('bet', { amount: 0 }));
    on('[data-pay]', b => { sound(b.dataset.pay === 'me' ? 'rake' : 'chips'); say('pay', { to: b.dataset.pay }); });
    on('[data-bar]', b => { sound('flip'); say('bar', { to: b.dataset.bar }); }); on('[data-play]', () => { sound('flip'); say('bar'); }); on('[data-drop]', () => say('bar', { drop: true }));
  }
  const status = p => (state().phase === 'bill' ? (p.ready ? 'prêt' : '') : p.busy ? 'choisit…' : [p.guard && 'videur', p.credit === 1 && 'à crédit', p.quitte && 'quitte ou double'].filter(Boolean).join(', '));

  /** Chaque ardoise qui bouge l'annonce au-dessus de son joueur. */
  function effects(prev, spot) {
    const S = state(), T = S.table, my = T.seats.find(s => s.id === S.you);
    for (const p of S.players) {
      const o = prev.players.find(x => x.id === p.id), xy = spot(p.id, '.av'); if (!o || !xy) continue; const d = p.slate - o.slate;
      if (S.phase === 'bet' && p.bet && p.bet !== o.bet) sound('chips');
      if (d && S.phase !== 'bet' && prev.phase !== 'bill') floatText(xy.x, xy.y - 26, d > 0 ? `+${nf(d)}` : `−${nf(-d)}`, d > 0 ? 'down' : 'up');
      if (d > 0 && p.id === S.you && prev.phase === 'result') sound('bad');
    }
    if (S.phase !== 'result' || prev.phase === 'result') return;
    if (T.up > 21) banner('Le croupier saute !', 'Une gorgée effacée pour chaque joueur de la main');
    if (!my) return sound('rake'); if (!my.net) return sound('push'); if (my.net < 0) return sound('lose', 150);
    sound('win'); const xy = spot(S.you, '.av'); if (xy) sparks(xy.x, xy.y, 26);
  }
  return { tally, glasses, strip, rules, bets, line, over, feed, bill, bind, state: status, effects, guard: GUARD };
}
