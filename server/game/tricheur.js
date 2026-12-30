// Le Tricheur : un blackjack normal, où un joueur tiré au sort s'enrichit en secret et achète des triches.
// Ce qui le trahirait (rôle, caisse noire, cartes vues) ne part que vers lui, jusqu'à la fin de la partie.
import { randomInt } from 'node:crypto';
import { handValue } from '../../public/js/engine/blackjack.js';
import { accepts } from '../../public/js/engine/onedeck.js';
import { CHEATS, FAIL_BONUS, HANDS, OFFER, PACK_HANDS, QUOTA, START_BOX, canStart, votesNeeded } from '../../public/js/engine/tricheur.js';
import { vals } from './blackjack.js';

const ROLE = 9000, RESULT = 10e3, VOTE = 45e3, VERDICT = 6000, cents = n => Math.round(n * 100) / 100;

const draw3 = () => { const all = Object.keys(CHEATS); return Array.from({ length: OFFER }, () => all.splice(randomInt(all.length), 1)[0]); };
/** Pire carte cachée possible pour le croupier : il doit tirer avec un total qui saute souvent. */
const trap = (shoe, up) => { for (const t of [16, 15, 14, 13, 12]) { const i = shoe.findIndex(c => c.v !== 11 && c.v + up === t); if (i >= 0) return i; } return -1; };

/** La pire carte à tirer pour cette main : celle qui la fait sauter, sinon celle qui la laisse entre 12 et 16. */
const slip = (shoe, cards) => {
  let at = -1, best = -Infinity;
  shoe.forEach((c, i) => { const { total, soft } = handValue([...vals(cards), c.v]), score = total > 21 ? 100 : !soft && total >= 12 && total <= 16 ? total : -total; if (score > best) { best = score; at = i; } });
  return at;
};

/** `BjRoom` est reçu en paramètre : room.js importe ce fichier, l'inverse ferait une boucle. */
export const tricheur = (BjRoom, refuse) => class extends BjRoom {
  get unit() { return this.s.min; }
  get cheat() { return this.on && this.players.find(p => p.id === this.cheatId && !p.left); }
  inHand(p) { return (this.phase === 'deal' && this.t.seats.some(s => s.id === p.id)) || super.inHand(p); }

  // ---------- Début, joueurs, administrateur ----------
  add(name) { if (this.on) refuse('Une partie du Tricheur est en cours. Attends la fin pour t’asseoir.'); return super.add(name); }
  start() {
    const people = this.people.filter(p => p.ws);
    if (!canStart(this.here.length, people.length)) refuse('Il faut au moins 4 joueurs, dont 3 humains connectés : un bot n’est jamais le tricheur.');
    Object.assign(this, { on: true, cheatId: people[randomInt(people.length)].id, no: 0, pack: 0, pot: 0, goal: this.s.seuil * this.here.length * this.unit, box: START_BOX * this.unit, spent: 0, log: [], voted: false, due: null, cleared: new Set(), over: null, vote: null, verdict: null, trick: null });
    this.cast = new Map(this.here.map(p => [p.id, p.name]));
    this.here.forEach(p => { p.chips = this.s.chips; p.run = 0; delete p.pending; }); this.t.shoe = [];
    this.phase = 'role'; this.arm(ROLE, () => this.open(), true); // chacun découvre son rôle en plein écran
  }
  admin(p, m) {
    if (this.on && ['settings', 'chips', 'bots'].includes(m.do)) refuse('Pas pendant une partie du Tricheur : attends la fin.');
    super.admin(p, m);
  }
  /** Personne n'est éliminé faute de jetons : la maison avance un nouveau tapis. */
  swapBroke(min) { for (const p of this.here) if (p.chips < min) { p.chips += this.s.chips; this.tell(`${p.name} est à sec : la maison lui avance ${this.s.chips} jetons.`); } }
  onLeave(p) {
    if (!this.on) return;
    if (this.phase === 'deal') this.t.leave(p.id);
    super.onLeave(p);
    if (p.id === this.cheatId) this.finish('fled'); else if (this.people.length < 3) this.finish('few');
  }

  // ---------- Une main ----------
  open() {
    if (this.on && this.due) { const last = this.due === 'final'; this.due = null; return this.startVote(last); }
    super.open();
  }
  deal() {
    const inn = this.here.filter(p => p.bet && p.bet <= p.chips); this.disarm(); if (!inn.length) return;
    inn.forEach(p => (p.chips -= p.bet)); this.no++; this.trick = { offer: draw3(), used: [], peek: false, spy: false, sleeve: null, log: [] }; this.players.forEach(p => (p.ready = false));
    // Paquet neuf toutes les deux mains, ou plus tôt s'il risque de manquer : un doublon doit toujours trahir une triche.
    const fresh = this.pack >= PACK_HANDS || this.t.shoe.length < inn.length * 4 + 6; this.pack = fresh ? 1 : this.pack + 1;
    this.t.deal(this.s, inn.map(p => ({ id: p.id, bet: p.bet, bank: p.chips })), { hold: true, fresh });
    this.t.seats.forEach(s => (s.hands[0].dark = true));
    if (fresh) this.tell('Paquet neuf : 52 cartes, toutes différentes. Le sabot est mélangé.');
    // Le moment de triche. Il finit quand tous les humains sont prêts : sa durée ne dit donc rien du tricheur.
    this.phase = 'deal'; this.arm(this.s.cheatTime * 1000, () => this.begin());
  }
  begin() { this.disarm(); this.t.go(); this.after(); }
  after(lead) {
    if (this.t.remixed) { this.t.remixed = false; this.pack = PACK_HANDS; this.tell('Paquet épuisé : les cartes des mains précédentes sont remélangées.'); }
    super.after(lead);
  }
  play(p, m) {
    if (m.t === 'ballot') return this.ballot(p, m.id);
    if (m.t === 'cheat') return this.doCheat(p, m);
    if (m.t === 'ready') { p.ready = true; return this.poke(); }
    if (!this.on) refuse('La partie est terminée.');
    super.play(p, m);
  }
  before(p, mv) {
    const k = this.trick, shoe = this.t.shoe; if (!k) return;
    if (k.trip?.id === p.id && 'HD'.includes(mv)) { const i = slip(shoe, this.t.cur.cards), end = shoe.length - 1; if (i >= 0) { [shoe[i], shoe[end]] = [shoe[end], shoe[i]]; k.trip.log.card = shoe[end]; } k.trip = null; }
    if (p.id !== this.cheatId || !k.sleeve) return;
    if ('HDP'.includes(mv)) this.t.shoe.push(k.sleeve); k.sleeve = null;
  }
  /** Le tricheur en savait plus que le tableau : ses coups éclairés ne sont pas notés. */
  grade(p, mv, can) {
    if (p.id === this.cheatId && (this.trick.peek || this.trick.spy || this.trick.sleeve)) return null;
    const d = super.grade(p, mv, can); return !d.ok && accepts(vals(this.t.cur.cards), this.t.up, mv) ? { ...d, ok: true, best: d.did, cost: 0 } : d;
  }
  showResult(ms, nets, then) {
    const u = this.unit;
    for (const { id, net } of nets) if (net > 0) { this.pot = cents(this.pot + Math.min(2 * u, net)); if (id === this.cheatId) this.box = cents(this.box + net); }
    this.trick.log.forEach(e => (e.net = nets.find(s => s.id === this.cheatId)?.net ?? 0));
    if (this.no >= HANDS) this.due = 'final'; else if (!this.voted && this.pot >= this.goal) this.due = 'mid';
    super.showResult(RESULT, nets, then);
  }

  // ---------- Triches ----------
  doCheat(p, m) {
    if (!this.on || p.id !== this.cheatId) refuse('Action inconnue.');
    const k = this.trick, mine = this.t.seats.find(s => s.id === p.id); if (this.phase !== 'deal' || !mine) refuse('Trop tard pour tricher.');
    if (!k.offer.includes(m.do)) refuse('Cette triche n’est pas proposée.'); if (k.used.includes(m.do)) refuse('Déjà fait.');
    const price = CHEATS[m.do].price, shoe = this.t.shoe, hand = mine.hands[0].cards; if (this.box < price * this.unit) refuse('Ta caisse noire est trop maigre.');
    const target = () => this.t.seats.find(s => s.id === m.id && s !== mine) || refuse('Choisis un joueur.');
    const e = {
      oeil: () => { k.peek = true; return {}; },
      espion: () => { k.spy = true; return { card: this.t.dealer[1] }; },
      defausse: () => { const gave = hand[0], card = this.t.draw(); hand[0] = card; shoe.splice(randomInt(shoe.length + 1), 0, gave); return { card, gave }; },
      echange: () => {
        const foe = target(), b = foe.hands[0].cards; [hand[0], b[0]] = [b[0], hand[0]]; return { victim: foe.id, card: hand[0], gave: b[0] };
      },
      croupier: () => { const i = trap(shoe, this.t.up); if (i < 0) refuse('Aucune mauvaise carte dans le paquet.'); const d = this.t.dealer, gave = d[1]; [d[1], shoe[i]] = [shoe[i], gave]; return { card: d[1], gave }; },
      manche: () => {
        // Une carte encore dans le paquet : le doublon n'apparaît que si l'original sort à son tour.
        const v = Number(m.value), left = shoe.filter(x => x.v === v); if (!Number.isInteger(v) || v < 2 || v > 11) refuse('Choisis une carte.');
        k.sleeve = { ...(left.length ? left[randomInt(left.length)] : { r: v === 11 ? 1 : v === 10 ? 10 + randomInt(4) : v, s: randomInt(4), v }) }; return { card: k.sleeve };
      },
      poisse: () => { const foe = target(), h = foe.hands[0].cards, i = trap(shoe, h[1].v); if (i < 0) refuse('Aucune mauvaise carte dans le paquet.'); const gave = h[0]; [h[0], shoe[i]] = [shoe[i], gave]; return { victim: foe.id, card: h[0], gave }; },
      banane: () => ({ victim: target().id }),
      preuve: () => {
        // Double d'une carte visible ailleurs sur la table, jamais chez le tricheur : il ne s'accuse pas lui-même.
        const foe = target(), h = foe.hands[0].cards, seen = [this.t.dealer[0], ...this.t.seats.filter(s => s !== foe && s !== mine).map(s => s.hands[0].cards[1])], gave = h[0];
        h[0] = { ...seen[randomInt(seen.length)] }; shoe.splice(randomInt(shoe.length + 1), 0, gave); return { victim: foe.id, card: h[0], gave };
      },
    }[m.do]();
    this.box = cents(this.box - price * this.unit); this.spent += price; k.used.push(m.do); const x = { hand: this.no, do: m.do, ...e }; k.log.push(x); this.log.push(x); if (m.do === 'banane') k.trip = { id: x.victim, log: x };
  }

  // ---------- Votes ----------
  get voters() { return this.people.filter(p => p.ws || p.ballot); }
  get suspects() { return this.people.filter(p => !this.cleared.has(p.id)).map(p => p.id); }
  startVote(last) {
    this.t.clear(); this.voted = true; this.vote = { last }; this.players.forEach(p => { p.ballot = null; p.bet = 0; }); this.phase = 'vote';
    this.arm(VOTE, () => this.count_());
  }
  ballot(p, id) {
    if (this.phase !== 'vote') refuse('Le vote est clos.');
    if (id !== 'none' && (id === p.id || !this.suspects.includes(id))) refuse('Vote impossible.');
    p.ballot = id; this.poke();
  }
  poke() {
    if (this.paused) return;
    if (this.phase === 'vote') { const v = this.voters; if (v.some(p => p.ws) && v.every(p => p.ballot)) { this.count_(); this.changed(); } return; }
    if (this.phase === 'deal') { const on = this.people.filter(p => p.ws && !p.away); if (on.length && on.every(p => p.ready)) { this.begin(); this.changed(); } return; }
    if (this.phase !== 'verdict' && this.phase !== 'role') super.poke();
  }
  count_() {
    this.disarm(); const voters = this.voters, need = votesNeeded(voters.length), id = this.suspects.find(s => voters.filter(p => p.ballot === s).length >= need) ?? null, right = id === this.cheatId;
    this.right = id && right ? voters.filter(p => p.ballot === id).map(p => p.id) : [];
    if (id && !right) { this.cleared.add(id); if (!this.vote.last) this.box += FAIL_BONUS * this.unit; }
    this.verdict = { id, name: id && this.cast.get(id), right, last: this.vote.last };
    this.phase = 'verdict'; this.arm(VERDICT, () => {
      if (right) this.finish('caught'); else if (this.vote.last) this.finish(this.spent >= QUOTA ? 'escaped' : 'timid'); else this.open();
    }, true);
  }
  /** caught : démasqué ; escaped : il gagne ; timid : pas assez triché ; fled : il est parti ; few : table trop vide. */
  finish(how) {
    if (!this.on) return; this.disarm(); this.again = null;
    // Partie coupée en pleine main : les mises non réglées reviennent à leurs propriétaires.
    if (['deal', 'play', 'dealer'].includes(this.phase)) for (const s of this.t.seats) { const p = this.players.find(x => x.id === s.id); if (p) p.chips = cents(s.bank + s.hands.reduce((n, h) => n + h.bet, 0)); }
    const winners = how === 'caught' ? this.right : how === 'escaped' ? [this.cheatId] : [], share = winners.length ? Math.floor(this.pot / winners.length) : 0;
    for (const p of this.here) if (winners.includes(p.id)) p.chips += share;
    this.over = { how, cheat: this.cheatId, name: this.cast.get(this.cheatId), winners: winners.map(id => this.cast.get(id)), share, hands: this.no, spent: this.spent,
      log: this.log.map(e => ({ ...e, victimName: e.victim && this.cast.get(e.victim) })) };
    this.on = false; this.t.clear(); this.phase = 'final'; this.players.forEach(p => { clearTimeout(p.think); p.think = null; p.bet = 0; });
    this.people.filter(p => p.stand).forEach(p => this.leave(p)); this.sweep(); this.changed();
  }

  // ---------- Ce que chacun voit ----------
  badge(p) { return { ...super.badge(p), cleared: !!this.on && this.cleared.has(p.id), answered: this.phase === 'vote' && !!p.ballot }; }
  table(me) {
    const base = super.table(me), done = this.phase === 'result', early = this.phase === 'deal';
    base.seats.forEach((s, i) => s.hands.forEach((h, j) => {
      const real = this.t.seats[i].hands[j], own = s.id === me.id; if (!real.dark || done || h.total > 21 || (own && !early)) return;
      const seen = h.cards.slice(1); Object.assign(h, { cards: [null, ...seen], ...handValue(vals(seen)), hid: true });
    }));
    if (this.phase === 'final') return { ...base, over: this.over };
    if (!this.on) return base;
    Object.assign(base, { no: this.no, of: HANDS, pack: this.pack, pot: this.pot, goal: this.goal, voted: this.voted, role: me.id === this.cheatId ? 'tricheur' : 'honnete' });
    if (this.phase === 'vote') base.vote = { last: this.vote.last, mine: me.ballot, need: votesNeeded(this.voters.length), who: this.suspects.filter(id => id !== me.id) };
    if (this.phase === 'verdict') base.verdict = this.verdict;
    if (me.id === this.cheatId) {
      const k = this.trick, mine = this.t.seats.find(s => s.id === me.id), live = ['deal', 'play', 'dealer'].includes(this.phase), turn = this.phase === 'play' && this.t.seat?.id === me.id;
      base.cheat = { box: this.box, spent: this.spent, sleeve: (live && k?.sleeve) || null, hole: live && k?.spy ? this.t.dealer[1] : null, next: turn && k.peek ? k.sleeve || this.t.top() : null,
        deal: early && mine ? { own: mine.hands[0].cards[0], offer: k.offer, used: k.used, foes: k.offer.includes('echange') ? this.t.seats.filter(s => s !== mine).map(s => ({ id: s.id, card: s.hands[0].cards[0] })) : [] } : null };
    }
    return base;
  }
};
