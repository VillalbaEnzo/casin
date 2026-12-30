// L'ardoise : un blackjack normal, où l'on mise des gorgées. Rien ne se boit pendant les mains :
// tout est noté sur l'ardoise de chacun, et l'addition tombe toutes les `every` mains, plafonnée à `cap`.
import { randomInt } from 'node:crypto';
import { BAR, EARLY, TIP } from '../../public/js/engine/ardoise.js';
import { total } from './blackjack.js';

const CHOICE = 25e3, GLANCE = 6500, BILL = 60e3;
const any = a => a[randomInt(a.length)];

/** `BjRoom` est reçu en paramètre : room.js importe ce fichier, l'inverse ferait une boucle. */
export const ardoise = (BjRoom, refuse) => class extends BjRoom {
  constructor(...a) { super(...a); this.since = 0; this.due = false; this.feed = []; this.check = []; }
  seat(...a) { return Object.assign(super.seat(...a), { slate: 0, wins: [], gift: 0, card: null, earn: false, guard: false, credit: 0, quitte: false, paid: 0, sent: 0 }); }
  report(p) { return { ...super.report(p), paid: p.paid, sent: p.sent }; }
  admin(p, m) { if (m.do === 'chips') refuse('Ici, on joue sans jetons.'); super.admin(p, m);
    // Une mise déjà posée peut ne plus convenir aux nouvelles règles : elle est à refaire.
    if (m.do === 'settings' && this.phase === 'bet') { this.here.forEach(x => { if (x.bet && !this.fits(x.bet)) x.bet = 0; }); this.poke(); }
  }
  /** Avec l'abandon, on mise deux par deux : la moitié d'une mise tombe toujours juste. */
  fits(n) { return n >= this.s.min && n <= this.s.limit && !(this.s.surr && n % 2); }

  // ---------- Une main ----------
  open() {
    if (this.due) return this.bill();
    // Les jetons ne servent qu'à faire tourner la table : chacun a toujours de quoi doubler ou séparer.
    this.here.forEach(p => { p.chips = this.s.chips; }); super.open();
  }
  deal() {
    this.players.forEach(p => { p.moves = 0; p.clean = true; }); this.feed = [];
    super.deal(); if (this.phase !== 'bet') this.since++;
  }
  before(p, mv) { p.moves++; if (!super.grade(p, mv, this.t.can()).ok) p.clean = false; }
  late(id) { super.late(id); const p = this.players.find(x => x.id === id); if (p) p.clean = false; }

  /** Pertes notées d'office. Les gains, eux, attendent le choix de chaque gagnant. */
  showResult(ms, nets, then) {
    for (const s of this.t.seats) {
      const p = this.here.find(x => x.id === s.id); if (!p) continue;
      if (p.quitte && s.net) { p.quitte = false; p.slate = s.net > 0 ? 0 : p.slate * 2; this.note(p, s.net > 0 ? 'quitteOk' : 'quitteKo'); }
      for (const h of s.hands) {
        if (h.net < 0) p.slate -= h.net;
        else if (h.result === 'Blackjack !') { if (p.slate) this.note(p, 'blackjack'); p.slate = 0; p.gift = Math.ceil(h.bet / 2); } // ardoise effacée, et la moitié de la mise à distribuer
        else if (h.net > 0) p.wins.push(h.net);
      }
      p.earn = this.s.bar && s.net > 0 && p.moves > 0 && p.clean;
    }
    if (total(this.t.dealer) > 21) for (const s of this.t.seats) { const p = this.here.find(x => x.id === s.id); if (p) p.slate = Math.max(0, p.slate - 1); }
    if (this.since >= this.s.every) this.due = true;
    for (const s of this.t.seats) { const p = this.here.find(x => x.id === s.id); if (p) this.serve(p); }
    const wait = this.pending;
    super.showResult(wait ? CHOICE : ms, nets, () => { this.settle(); then(); });
    if (wait) { this.quiet = false; const d = this.armed || this.frozen; if (d) d.quiet = false; } // un choix à faire : le compte à rebours se voit
  }
  get pending() { return this.people.some(p => p.wins.length || p.card || this.gift(p)); }
  /** Gorgées qu'un blackjack oblige à distribuer. Sans personne à viser, il n'y en a pas. */
  gift(p) { return p.gift && this.targets(p).length ? p.gift : 0; }
  /** Au hasard : pour un bot, ou pour qui a laissé passer le temps. */
  scatter(p) { while (this.gift(p)) this.pay(p, any(this.targets(p)).id); }
  note(p, what, to, n) { this.feed.push({ by: p.id, name: p.name, do: what, to: to?.id, toName: to?.name, n }); }
  /** Choix faits : la carte du bar arrive. Un bot décide aussitôt. */
  serve(p) {
    if (p.bot) this.scatter(p);
    if (p.bot) while (p.wins.length) { const t = this.targets(p); this.pay(p, t.length && (p.slate < 2 || Math.random() < 0.4) ? any(t).id : 'me'); }
    if (p.wins.length || this.gift(p) || !p.earn) return;
    p.earn = false; const list = Object.keys(BAR).filter(k => this.usable(p, k)); p.card = list.length ? any(list) : null;
    if (p.bot && p.card) { const k = p.card; if (k === 'quitte' && Math.random() < 0.5) p.card = null; else this.bar(p, BAR[k].aim ? any(this.targets(p)).id : null); }
  }
  /** Joueurs que `p` peut viser. */
  targets(p) { return this.here.filter(x => x !== p && !x.guard); }
  target(p, id) {
    const t = this.here.find(x => x.id === id && x !== p) || refuse('Choisis un joueur.');
    if (t.guard) refuse(`Le videur protège ${t.name}.`); return t;
  }
  usable(p, k) {
    if (BAR[k].aim && !this.targets(p).length) return false;
    return { partage: p.slate >= 2, pourboire: p.slate > 0, eau: p.slate > 0, quitte: p.slate > 0, surprise: !this.due && this.since >= EARLY, credit: !p.credit, videur: !p.guard }[k] ?? true;
  }
  /** Une main gagnée : effacer sa mise de son ardoise, ou l'envoyer à quelqu'un. */
  pay(p, to) {
    if (this.gift(p)) { // une gorgée à la fois : on peut arroser plusieurs joueurs
      if (to === 'me') refuse('Un blackjack se distribue aux autres.');
      const t = this.target(p, to), l = this.feed.at(-1); p.gift--; t.slate++; p.sent++;
      if (l?.do === 'envoie' && l.by === p.id && l.to === t.id) l.n++; else this.note(p, 'envoie', t, 1); return;
    }
    if (!p.wins.length) refuse('Rien à régler.');
    if (to === 'me') { const n = Math.min(p.slate, p.wins.shift()); p.slate -= n; if (n) this.note(p, 'efface', null, n); return; }
    const t = this.target(p, to), n = p.wins.shift(); t.slate += n; p.sent += n; this.note(p, 'envoie', t, n);
  }
  bar(p, to) {
    const k = p.card; if (!k) refuse('Tu n’as pas de carte du bar.'); if (!this.usable(p, k)) { p.card = null; return; } // devenue inutile entre-temps
    const t = BAR[k].aim ? this.target(p, to) : null; let n;
    ({
      tournee: () => this.here.forEach(x => x.slate++),
      partage: () => { n = Math.floor(p.slate / 2); p.slate -= n; t.slate += n; p.sent += n; },
      pourboire: () => { n = Math.min(TIP, p.slate); p.slate -= n; t.slate += n; p.sent += n; },
      surprise: () => { this.due = true; }, credit: () => { p.credit = 1; }, videur: () => { p.guard = true; }, quitte: () => { p.quitte = true; },
      eau: () => { n = Math.min(TIP, p.slate); p.slate -= n; },
    })[k]();
    p.card = null; this.note(p, k, t, n);
  }
  /** Temps écoulé : ce qui n'a pas été choisi efface l'ardoise du gagnant, et la carte est perdue. Un blackjack, lui, se distribue au hasard. */
  settle() { for (const p of this.players) { if (this.gift(p)) { this.tell(`${p.name} n’a pas choisi : son blackjack est distribué au hasard.`); this.scatter(p); } p.gift = 0; while (p.wins.length) this.pay(p, 'me'); p.card = null; p.earn = false; } }

  // ---------- L'addition ----------
  bill() {
    this.disarm(); this.t.clear(); this.due = false; this.since = 0; this.phase = 'bill';
    this.check = this.here.map(p => {
      p.ready = !!p.bot; p.bet = 0; p.guard = false;
      if (p.credit === 1) { p.credit = 2; return { id: p.id, name: p.name, n: 0, owed: p.slate, later: true }; }
      const owed = p.slate, n = Math.min(owed, this.s.cap + (p.credit === 2 ? 1 : 0)); p.slate = 0; p.credit = 0; p.paid += n; return { id: p.id, name: p.name, n, owed };
    });
    this.people.forEach(p => this.send(p, { t: 'report', r: this.report(p) }));
    this.arm(BILL, () => this.open());
  }
  poke() {
    if (this.phase !== 'bill') return super.poke(); if (this.paused) return;
    const on = this.people.filter(p => p.ws && !p.away); if (on.length && on.every(p => p.ready)) { this.open(); this.changed(); }
  }
  play(p, m) {
    if (m.t === 'ready') { if (this.phase !== 'bill') return; p.ready = true; return this.poke(); }
    if (m.t === 'bet' && m.amount && !this.fits(Number(m.amount))) refuse(this.s.surr ? `Mise deux par deux, jusqu’à ${this.s.limit} gorgées.` : `Mise entre 1 et ${this.s.limit}.`);
    if (m.t !== 'pay' && m.t !== 'bar') return super.play(p, m);
    if (this.phase !== 'result') refuse('Trop tard.');
    if (m.t === 'pay') this.pay(p, m.to); else if (m.drop) p.card = null; else this.bar(p, m.to);
    this.serve(p);
    // Plus personne à attendre : on laisse juste le temps de lire.
    const go = this.again; if (go && !this.pending && this.until - Date.now() > GLANCE * this.speed) this.arm(GLANCE, () => { this.again = null; go(); }, true);
  }

  // ---------- Ce que chacun voit ----------
  badge(p) { return { ...super.badge(p), slate: p.slate, guard: p.guard, credit: p.credit, quitte: p.quitte, ready: this.phase === 'bill' && !!p.ready, busy: this.phase === 'result' && !!(p.wins.length || p.card || this.gift(p)) }; }
  table(me) {
    return { ...super.table(me), in: Math.max(0, this.s.every - this.since), due: this.due, feed: this.phase === 'result' ? this.feed : [], win: this.phase === 'result' ? me.wins[0] ?? 0 : 0, gift: this.phase === 'result' ? this.gift(me) : 0, bar: this.phase === 'result' && !me.wins.length ? me.card : null, check: this.phase === 'bill' ? this.check : null };
  }
};
