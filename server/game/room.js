// Une table : joueurs, jetons, droits de l'administrateur et déroulé de la partie.
// Le serveur garde l'état complet et n'envoie à chacun que ce qu'il a le droit de voir.
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { EMOTES, LEVELS, TABLES, cleanSettings, cleanName } from '../../public/js/engine/tables.js';
import { advise, cellOf, cleanRules, evs, explain, handValue, memo1 } from '../../public/js/engine/blackjack.js';
import { Journal, judgeBj } from '../../public/js/journal.js';
import { hilo } from '../../public/js/engine/count.js';
import { bjBet, bjMove, botName, heAct } from './bots.js';
import { BjTable, vals } from './blackjack.js';
import { Hand, best, deck } from './holdem.js';
import { judgeHe } from './judge.js';
import { tricheur } from './tricheur.js';
import { ardoise } from './ardoise.js';
import { cleanAnswer, makeQuestion, pickItems } from './quiz.js';

export class Refus extends Error {}
const refuse = text => { throw new Refus(text); };
const rng = () => randomInt(2 ** 32) / 2 ** 32;
const fmt = n => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n);
const HOST_GRACE = 120e3;
const between = (a, b) => a + Math.random() * (b - a);

class Room {
  constructor(code, game, settings) {
    this.code = code; this.game = game; this.side = TABLES[game].side; this.s = cleanSettings(game, settings);
    this.players = []; this.phase = 'lobby'; this.paused = false; this.locked = false; this.seatNo = 0; this.idleSince = Date.now(); this.speed = 1;
  }
  // ---------- Joueurs ----------
  get here() { return this.players.filter(p => !p.left); }
  get people() { return this.here.filter(p => !p.bot); }
  get host() { return this.players.find(p => p.id === this.hostId); }
  add(rawName) {
    const name = cleanName(rawName); if (!name) refuse('Pseudo : 2 à 16 caractères, lettres, chiffres, espace, point ou tiret.');
    if (this.locked) refuse('L’administrateur a fermé la table aux nouveaux joueurs.');
    if (this.people.length >= this.s.max) refuse('Cette table est complète.');
    if (this.here.some(p => p.name.toLowerCase() === name.toLowerCase())) refuse('Ce pseudo est déjà pris à cette table.');
    // Table remplie par des bots : l'un d'eux cède sa place, de préférence hors d'une main.
    if (this.here.length >= this.s.max) { const bots = this.here.filter(p => p.bot); this.leave(bots.find(p => !this.inHand(p)) || bots[0]); }
    const p = this.seat(name); this.hostId ??= p.id;
    this.tell(`${name} s’assoit à la table.`, p); return p;
  }
  seat(name, bot = 0) {
    const p = { id: randomUUID().slice(0, 8), token: randomBytes(24).toString('base64url'), name, chips: this.s.chips ?? 0, ws: null, away: false, no: this.seatNo++, score: 0, right: 0, dec: 0, good: 0, bet: 0, run: 0, bot, j: new Journal(this.game) };
    this.players.push(p); return p;
  }
  /** Ajoute jusqu'à `n` bots, dans la limite des places libres. */
  addBots(n, level) {
    n = Math.min(Math.max(0, Math.round(Number(n)) || 0), this.s.max - this.here.length); level = Object.hasOwn(LEVELS, level) ? Number(level) : 2;
    const added = Array.from({ length: n }, () => this.seat(botName(this.here.map(p => p.name)), level).name);
    if (n) this.tell(n === 1 ? `${added[0]} s’assoit à la table.` : `${n} bots s’assoient à la table.`);
    return n;
  }
  /** Un bot ruiné laisse sa place à un autre : la partie ne s'arrête pas faute d'adversaires. */
  swapBroke(min) {
    for (const p of this.here.filter(x => x.bot && x.chips < min)) { p.left = true; const q = this.seat(botName(this.here.map(x => x.name)), p.bot); this.tell(`${p.name} est à sec. ${q.name} prend sa place.`); }
  }
  connect(p, ws) {
    if (p.ws && p.ws !== ws) { this.send(p, { t: 'replaced' }); p.ws.seat = null; }
    p.ws = ws; clearTimeout(p.grace); if (p.j.hands || p.j.dec) this.send(p, { t: 'report', r: this.report(p) }); this.changed(); this.poke();
  }
  disconnect(p) {
    p.ws = null; this.idleSince = Date.now(); if (this.closed) return; // une table fermée ne relance aucun délai
    if (p.id === this.hostId) p.grace = setTimeout(() => { if (!p.ws && p.id === this.hostId) this.passHost(); }, HOST_GRACE);
    this.changed(); this.poke();
  }
  /** Bilan du joueur. Un entraînement à plusieurs alimente déjà ses révisions (`fed`). */
  report(p) { return p.j.report({ rules: cleanRules(this.s), fed: this.side === 'entrainement' }); }
  /** Départ, demandé ou non (`kicked`). Renvoie le bilan. */
  leave(p, kicked) {
    if (!p || p.left) return;
    const cut = this.atStake(p); if (cut) { p.j.hand(-cut); p.j.cut = cut; } const r = this.report(p);
    p.left = true; clearTimeout(p.grace); clearTimeout(p.think); const ws = p.ws; p.ws = null; if (ws) ws.seat = null; this.idleSince = Date.now();
    ws?.push({ t: kicked ? 'kicked' : 'left', r });
    this.tell(kicked ? `${p.name} a été retiré de la table.` : `${p.name} quitte la table.`);
    if (p.id === this.hostId) this.passHost();
    this.onLeave(p); this.sweep(); this.changed(); this.poke(); return { report: r };
  }
  passHost(to) {
    const next = to || this.people.find(p => p.ws && p.id !== this.hostId) || this.people.find(p => p.id !== this.hostId); if (!next) return;
    this.hostId = next.id; this.tell(`${next.name} administre maintenant la table.`); this.changed();
  }
  inHand() { return false; }
  /** Jetons engagés dans la main en cours, perdus si le joueur part maintenant. */
  atStake() { return 0; }
  sweep() { this.players = this.players.filter(p => !p.left || this.inHand(p)); }
  get idle() { return this.people.every(p => !p.ws) ? Date.now() - this.idleSince : 0; }
  close() { this.disarm(); this.players.forEach(p => { clearTimeout(p.grace); clearTimeout(p.think); }); this.closed = true; }

  // ---------- Minuterie et envoi ----------
  /** `quiet` : délai de mise en scène, sans compte à rebours affiché. */
  arm(ms, fn, quiet = false) { this.disarm(); ms *= this.speed; this.run({ ms, total: ms, fn, quiet }); }
  /** Table suspendue : le délai est mis de côté et repartira avec le temps qu'il lui restait. */
  run(d) {
    this.quiet = d.quiet; this.total = d.total; if (this.paused) { this.frozen = d; return; }
    this.armed = d; this.until = Date.now() + d.ms; this.timer = setTimeout(() => { this.disarm(); d.fn(); this.changed(); }, d.ms);
  }
  disarm() { clearTimeout(this.timer); this.timer = this.frozen = this.armed = null; this.until = 0; this.total = 0; }
  /** Suspend ou relance la partie sur-le-champ, même en pleine main. */
  pause(on) {
    if (on === this.paused) return; this.paused = on; this.tell(on ? 'La table est suspendue.' : 'La partie reprend.');
    if (on) { if (this.timer) { clearTimeout(this.timer); this.timer = null; this.frozen = { ...this.armed, ms: Math.max(0, this.until - Date.now()) }; this.until = 0; } return; }
    const d = this.frozen; this.frozen = null; if (d) this.run(d); this.resume(); this.poke();
  }
  send(p, m) { p.ws?.push(m); }
  tell(text, except) { this.here.forEach(p => p !== except && this.send(p, { t: 'notice', text })); }
  changed() {
    if (this.dirty || this.closed) return; this.dirty = true;
    setImmediate(() => { this.dirty = false; this.here.forEach(p => p.ws && this.send(p, { t: 'state', room: this.view(p) })); });
  }
  view(me) {
    return { code: this.code, game: this.game, side: this.side, settings: this.s, phase: this.phase, paused: this.paused, locked: this.locked, you: me.id, host: this.hostId, stand: !!me.stand, staked: this.atStake(me),
      left: this.quiet ? 0 : this.frozen ? this.frozen.ms : this.until ? Math.max(0, this.until - Date.now()) : 0, total: this.total || 0,
      players: this.here.map(p => ({ id: p.id, name: p.name, chips: p.chips, pending: p.pending ?? null, online: !!p.ws || !!p.bot, bot: p.bot, run: p.run, next: !!p.next, away: p.away, score: p.score, right: p.right, dec: p.dec, good: p.good, ...this.badge(p) })),
      table: this.table(me) };
  }
  badge() { return {}; }

  // ---------- Messages ----------
  handle(p, m) {
    if (m.t === 'leave') return this.leave(p);
    if (m.t === 'stand') { p.stand = !!m.on; if (p.stand && !this.inHand(p)) return this.leave(p); return this.changed(); } // se lever à la fin de la main
    if (m.t === 'away') { p.away = !!m.on; this.changed(); return this.poke(); }
    if (m.t === 'admin') { if (p.id !== this.hostId) refuse('Seul l’administrateur peut faire ça.'); this.admin(p, m); this.changed(); return; }
    if (m.t === 'emote') { const now = Date.now(); if (now - (p.emoted || 0) > 900) { p.emoted = now; this.emote(p, m.e); } return; }
    if (this.paused) refuse('La table est suspendue par l’administrateur.');
    if (m.t === 'next') { if (this.phase !== 'result') return; p.next = true; this.changed(); return this.skip(); }
    this.play(p, m); this.changed();
  }
  emote(p, e) { if (Number.isInteger(e) && EMOTES[e]) this.here.forEach(x => this.send(x, { t: 'emote', id: p.id, e })); }
  /** Fin de main écourtée dès que tous les joueurs présents en ont vu assez. */
  skip() { if (this.phase === 'result' && this.again && this.people.filter(p => p.ws && !p.away).every(p => p.next || p.stand)) { const go = this.again; this.again = null; this.disarm(); go(); this.changed(); } }
  /** Affiche le résultat pendant `ms`, puis enchaîne. `nets` : [{ id, net }]. */
  showResult(ms, nets, then) {
    const go = () => { this.people.filter(p => p.stand).forEach(p => this.leave(p)); then(); };
    this.phase = 'result'; this.settleUp(); this.sweep(); this.players.forEach(p => (p.next = false));
    for (const { id, net } of nets) {
      const p = this.players.find(x => x.id === id); if (!p) continue;
      p.run = net > 0 ? p.run + 1 : net < 0 ? 0 : p.run; p.last = { bet: p.bet, net };
      if (!p.bot) { p.j.hand(net); this.send(p, { t: 'report', r: this.report(p) }); }
      if (p.bot && net && Math.random() < 0.3) { clearTimeout(p.think); p.think = setTimeout(() => !p.left && this.emote(p, net > 0 ? [0, 3, 4][randomInt(3)] : [2, 5][randomInt(2)]), between(500, 1800) * this.speed); }
    }
    this.again = go; this.arm(ms, () => { this.again = null; go(); }, true);
  }
  admin(p, m) {
    const target = () => this.here.find(x => x.id === m.id) || refuse('Ce joueur n’est plus là.');
    switch (m.do) {
      case 'start': if (this.phase !== 'lobby' && this.phase !== 'final') refuse('La partie est déjà lancée.'); this.paused = false; return this.start();
      case 'settings': {
        const old = this.s; this.s = cleanSettings(this.game, m.settings, old);
        if (this.phase === 'lobby' && this.s.chips !== old.chips) this.here.forEach(x => x.chips === old.chips && (x.chips = this.s.chips));
        this.tell(this.phase === 'lobby' ? 'Les règles de la table ont changé.' : 'Les règles ont changé. Elles s’appliquent dès la prochaine main.'); return;
      }
      case 'chips': {
        const n = Number(m.chips); if (this.s.chips === undefined || !Number.isInteger(n) || n < 0 || n > 1e7) refuse('Montant invalide.');
        const list = m.id === 'all' ? this.here : [target()];
        for (const x of list) if (this.inHand(x)) x.pending = n; else x.chips = n;
        this.tell(m.id === 'all' ? `Tout le monde repart avec ${fmt(n)} jetons.` : `${list[0].name} a maintenant ${fmt(n)} jetons${list[0].pending != null ? ', dès la fin de la main' : ''}.`);
        return this.poke();
      }
      case 'kick': { const x = target(); if (x === p) refuse('Pour partir, quitte la table.'); return this.leave(x, true); }
      case 'host': { const x = target(); if (x.bot) refuse('Un bot ne peut pas administrer la table.'); return this.passHost(x); }
      case 'bots': { if (this.here.length >= this.s.max) refuse('La table est complète.'); if (!this.addBots(m.n, m.level)) refuse('Nombre de bots invalide.'); return this.poke(); }
      case 'lock': this.locked = !!m.on; return;
      case 'pause': if (m.on && ['lobby', 'final'].includes(this.phase)) refuse('Aucune partie à suspendre.'); return this.pause(!!m.on);
      default: refuse('Action inconnue.');
    }
  }
  /** Fin de main : montants fixés entre-temps par l'administrateur, puis départs. */
  settleUp() { for (const p of this.players) if (p.pending != null) { p.chips = p.pending; delete p.pending; } }
  /** `resume` relance une table arrêtée entre deux mains. `poke` ne fait rien tant que la table est suspendue. */
  onLeave() {} resume() {} poke() {}
  late(id) { const p = this.players.find(x => x.id === id); if (p) p.j.late++; }
  /** Un joueur déconnecté ne fait pas attendre toute la table. */
  turnTime(p) { return (p?.ws && !p.away ? this.s.time : Math.min(6, this.s.time)) * 1000; }
}

// ---------- Blackjack (partie ou entraînement coaché) ----------
class BjRoom extends Room {
  constructor(...a) { super(...a); this.t = new BjTable(rng); this.count = 0; }
  start() { this.open(); }
  inHand(p) { return ['play', 'dealer'].includes(this.phase) && this.t.seats.some(s => s.id === p.id); }
  atStake(p) { return this.inHand(p) ? this.t.seats.find(s => s.id === p.id).hands.reduce((n, h) => n + h.bet, 0) : 0; }
  open() {
    this.disarm(); this.t.clear(); this.players.forEach(p => { p.bet = 0; p.pass = false; p.coach = null; clearTimeout(p.think); p.think = null; }); this.swapBroke(this.s.min); this.sweep();
    this.phase = this.paused ? 'pause' : 'bet'; this.poke();
  }
  /** Les bots misent chacun à leur rythme. */
  think(p) {
    p.think = setTimeout(() => {
      p.think = null; if (this.paused || this.phase !== 'bet' || p.left || p.chips < this.s.min) return;
      p.bet = bjBet(p.bot, { min: this.s.min, limit: this.s.limit, chips: p.chips, count: this.count / Math.max(0.5, this.t.shoe.length / 52), last: p.last }); this.poke();
    }, between(400, 1900) * this.speed);
  }
  resume() { if (this.phase === 'pause') this.open(); }
  poke() {
    if (this.paused) return;
    if (this.phase === 'play') { const p = this.players.find(x => x.id === this.t.seat?.id); if (p && !p.ws && this.until - Date.now() > this.turnTime(p)) this.armTurn(); return; }
    if (this.phase !== 'bet') return;
    this.here.forEach(p => { if (p.bet > p.chips) p.bet = 0; });
    this.here.forEach(p => { if (p.bot && !p.bet && !p.think && p.chips >= this.s.min) this.think(p); });
    const inn = this.here.filter(p => p.bet), wait = this.here.filter(p => (p.ws || p.bot) && !p.away && !p.pass && !p.bet && p.chips >= this.s.min), people = inn.some(p => !p.bot);
    // Des bots seuls ne jouent que si un humain a choisi de passer ce tour et regarde.
    if (!inn.length || !(people || this.people.some(p => p.ws && !p.away && p.pass))) this.disarm();
    else if (!wait.length) this.deal(); else if (!this.timer && people && wait.some(p => !p.bot)) this.arm(this.s.time * 1000, () => this.deal());
    this.changed();
  }
  deal() {
    const inn = this.here.filter(p => p.bet && p.bet <= p.chips); this.disarm(); if (!inn.length) return;
    inn.forEach(p => (p.chips -= p.bet)); this.phase = 'play';
    this.t.deal(this.s, inn.map(p => ({ id: p.id, bet: p.bet, bank: p.chips })));
    if (this.t.shuffled) { this.count = 0; this.tell('Le sabot est mélangé.'); }
    this.after((inn.length + 1) * 2 * 130);
  }
  armTurn(lead = 0) {
    const id = this.t.seat.id, bot = this.players.find(p => p.id === id && p.bot);
    if (bot) return this.arm(lead + between(700, 1500), () => {
      if (this.t.seat?.id !== id) return; const can = this.t.can(), mv = bjMove(bot.bot, vals(this.t.cur.cards), this.t.up, this.s, can);
      if (this.game === 'coach') this.judge(bot, mv, can); this.before(bot, mv); if (!this.t.act(mv)) this.t.act('S'); this.after();
    }, true);
    this.arm(lead + this.turnTime(this.players.find(p => p.id === id)), () => { if (this.t.seat?.id === id) { this.late(id); this.t.act('S'); this.after(); } });
  }
  after(lead = 0) {
    for (const s of this.t.seats) { const p = this.players.find(x => x.id === s.id); if (p) p.chips = s.bank; }
    if (this.t.phase === 'play') { this.phase = 'play'; return this.armTurn(lead); }
    // Le croupier retourne ses cartes une à une ; le résultat reste caché jusqu'à la dernière.
    this.phase = 'dealer'; this.shown = 1; this.arm(lead + 800, () => this.reveal(), true);
  }
  reveal() {
    if (this.shown < this.t.dealer.length) { this.shown++; this.arm(this.shown < this.t.dealer.length ? 950 : 750, () => this.reveal(), true); return; }
    for (const c of [...this.t.dealer, ...this.t.seats.flatMap(s => s.hands.flatMap(h => h.cards))]) this.count += hilo(c.r);
    for (const s of this.t.seats) { const p = this.players.find(x => x.id === s.id); if (p) p.chips = Math.round((s.bank + s.payout) * 100) / 100; }
    this.showResult(6500, this.t.seats, () => this.open());
  }
  onLeave(p) { p.bet = 0; if (this.phase === 'play') { const was = this.t.seat; this.t.leave(p.id); if (this.t.phase !== 'play' || this.t.seat !== was) this.after(); } }
  play(p, m) {
    if (m.t === 'bet') {
      if (this.phase !== 'bet') refuse('Les mises sont fermées.');
      if (!m.amount) { p.bet = 0; p.pass = true; return this.poke(); }
      const n = Number(m.amount); if (!Number.isInteger(n) || n < this.s.min || n > this.s.limit) refuse(`Mise entre ${fmt(this.s.min)} et ${fmt(this.s.limit)} jetons.`);
      if (n > p.chips) refuse('Tu n’as pas assez de jetons.');
      p.bet = n; p.pass = false; return this.poke();
    }
    if (m.t !== 'move') refuse('Action inconnue.');
    if (this.phase !== 'play' || this.t.seat?.id !== p.id) refuse('Ce n’est pas ton tour.');
    const can = this.t.can(); if (!Object.hasOwn(can, m.move) || !can[m.move]) refuse('Coup impossible ici.');
    if (this.game === 'coach') this.judge(p, m.move, can);
    p.j.note(this.grade(p, m.move, can)); this.before(p, m.move);
    this.t.act(m.move); this.after();
  }
  grade(p, mv, can) { return judgeBj(vals(this.t.cur.cards), this.t.up, this.s, can, mv, this.t.cur.bet); }
  /** Juste avant qu'un joueur, humain ou bot, joue son coup. */
  before() {}
  judge(p, mv, can) {
    const r = cleanRules(this.s), v = vals(this.t.cur.cards), up = this.t.up, right = advise(v, up, r, can), ev = evs(v, up, r, can), ok = mv === right;
    p.dec++; if (ok) p.good++;
    p.coach = { ok, mv, best: right, memo: memo1(v, up, r), why: explain(v, up, r, right), ev };
    const cell = cellOf(v, up); // alimente la répétition espacée du compte, comme à la table libre
    if (cell && right === advise(v, up, r)) this.send(p, { t: 'attempt', a: { item: cell, answer: mv, correct: ok, cost: Math.max(0, ev[right] - ev[mv]), ms: 5000 } });
  }
  badge(p) { return { bet: this.phase === 'bet' ? p.bet : 0, pass: !!p.pass }; }
  table(me) {
    const t = this.t, done = this.phase === 'result', open = this.phase === 'dealer' ? this.shown : 1, name = id => this.players.find(p => p.id === id)?.name ?? 'Parti';
    this.names = t.seats.length ? { ...this.names, ...Object.fromEntries(this.players.map(p => [p.id, p.name])) } : {};
    const cards = done ? t.dealer : t.dealer.slice(0, Math.max(this.s.enhc ? 1 : 2, open)).map((c, i) => (i < open ? c : null)), seen = cards.filter(Boolean);
    return { dealer: cards, up: seen.length > 1 ? handValue(vals(seen)).total : seen.length ? t.up : 0, shoe: t.shoe.length / (this.s.decks * 52),
      seats: t.seats.map((s, i) => ({ id: s.id, name: this.names[s.id] ?? name(s.id), net: done ? s.net : 0, turn: i === t.turn, hands: s.hands.map((h, j) => ({ cards: h.cards, bet: h.bet, doubled: !!h.doubled, result: done ? h.result : undefined, net: done ? h.net : undefined, ...handValue(vals(h.cards)), on: i === t.turn && j === t.hand })) })),
      can: t.seat?.id === me.id ? t.can() : null, coach: this.game === 'coach' ? me.coach || null : null };
  }
}

const TricheRoom = tricheur(BjRoom, refuse), ArdoiseRoom = ardoise(BjRoom, refuse);

// ---------- Hold'em ----------
class HeRoom extends Room {
  start() { this.deal(); }
  inHand(p) { return ['play', 'runout'].includes(this.phase) && this.h.seats.some(s => s.id === p.id); }
  atStake(p) { const s = this.inHand(p) && this.h.seats.find(x => x.id === p.id); return s && !s.folded ? s.total : 0; }
  ready() { return this.here.filter(p => (p.ws || p.bot) && !p.away && p.chips > 0).sort((a, b) => a.no - b.no); }
  deal() {
    this.disarm(); this.swapBroke(1); this.sweep(); const list = this.ready();
    if (this.paused || !this.enough(list)) { this.phase = this.paused ? 'pause' : 'wait'; this.h = null; return; }
    // Le bouton passe au joueur suivant, même si des sièges se sont libérés.
    const button = Math.max(0, list.findIndex(p => p.no > (this.buttonNo ?? -1))); this.buttonNo = list[button].no;
    this.names = Object.fromEntries(list.map(p => [p.id, p.name]));
    this.h = new Hand({ players: list.map(p => ({ id: p.id, stack: p.chips })), sb: this.s.sb, bb: this.s.bb, button, cards: deck(rng) });
    this.phase = 'play'; this.after(list.length * 2 * 110);
  }
  /** Au moins deux joueurs, dont un humain. */
  enough(list = this.ready()) { return list.length >= 2 && list.some(p => !p.bot); }
  after(lead = 0) {
    const h = this.h;
    for (const s of h.seats) { const p = this.players.find(x => x.id === s.id); if (p) p.chips = s.stack; }
    if (h.phase === 'done') return this.showResult(h.shown ? 8000 : 3500, h.seats, () => this.deal());
    if (h.runout) { this.phase = 'runout'; this.arm(1600, () => { h.step(); this.after(); }, true); return; }
    if (this.street !== h.street) { this.street = h.street; if (h.street) lead += 700; }
    const id = h.seat.id, bot = this.players.find(p => p.id === id && p.bot);
    const watched = h.live.some(s => !this.players.find(p => p.id === s.id)?.bot); // plus d'humain dans le coup : on accélère
    if (bot) return this.arm((lead + between(600, 1500) + (h.options().call > h.pot / 3 ? 700 : 0)) * (watched ? 1 : 0.4), () => {
      const s = h.seat, a = heAct(bot.bot, { hole: s.hole, board: h.board, pot: h.pot, bet: s.bet, stack: s.stack, foes: h.live.length - 1, bb: h.bb, o: h.options() });
      if (!h.act(a.do, a.to)) h.act('call'); this.after();
    }, true);
    this.arm(lead + this.turnTime(this.players.find(p => p.id === id)), () => { this.late(id); h.act(h.options().call ? 'fold' : 'call'); this.after(); });
  }
  resume() { if (this.phase === 'pause') this.deal(); }
  onLeave(p) { if (this.inHand(p)) { const was = this.h.seat, st = this.h.street; this.h.leave(p.id); if (this.h.phase === 'done' || this.h.seat !== was || this.h.street !== st) this.after(); } }
  poke() {
    if (this.paused) return;
    if (this.phase === 'wait' && !this.paused && this.enough()) { this.deal(); this.changed(); }
    if (this.phase === 'play') { const p = this.players.find(x => x.id === this.h.seat?.id); if (p && !p.ws && this.until - Date.now() > this.turnTime(p)) this.after(); }
  }
  play(p, m) {
    if (m.t !== 'act') refuse('Action inconnue.');
    if (this.phase !== 'play' || this.h.seat?.id !== p.id) refuse('Ce n’est pas ton tour.');
    const d = judgeHe(this.h, m.do); if (!this.h.act(m.do, Number(m.to))) refuse('Montant de relance impossible.');
    p.j.note(d);
    this.after();
  }
  table(me) {
    const h = this.h; if (!h) return null;
    const done = h.phase === 'done', mine = h.seats.find(s => s.id === me.id);
    return { board: h.board, pot: h.pot, street: h.street, turn: h.seat?.id ?? null, shown: !!h.shown,
      seats: h.seats.map((s, i) => { const see = s === mine || ((done && h.shown || h.runout) && !s.folded); return { id: s.id, name: this.names[s.id], stack: s.stack, bet: s.bet, folded: s.folded, allIn: !s.folded && !s.stack && !done, last: s.last ?? null, button: i === h.button, sb: i === h.sbAt, bb: i === h.bbAt, hole: see ? s.hole : [null, null], hand: done && h.shown && !s.folded ? s.best.name : null, won: done ? s.won : 0, net: done ? s.net : 0 }; }),
      mine: mine && !mine.folded && h.board.length >= 3 ? best([...mine.hole, ...h.board]).name : null, opts: h.seat && h.seat === mine ? h.options() : null };
  }
}

// ---------- Quiz ----------
class QuizRoom extends Room {
  start() { this.players.forEach(p => { p.score = 0; p.right = 0; }); this.items = pickItems(this.s.topic, this.s.n); this.no = -1; this.rules = cleanRules(this.s); this.ask(); }
  ask() {
    this.disarm(); this.no++;
    if (this.no >= this.items.length) { this.phase = 'final'; return; }
    if (this.paused) { this.no--; this.phase = 'pause'; return; }
    this.cur = makeQuestion(this.items[this.no], this.rules); this.phase = 'question';
    this.players.forEach(p => { p.answer = undefined; p.ready = !!p.bot; p.last = null; p.luck = p.bot && Math.random() < [0, 0.4, 0.65, 0.88][p.bot]; });
    this.arm(this.s.time * 1000 + this.cur.lead, () => this.reveal());
  }
  resume() { if (this.phase === 'pause') this.ask(); }
  poke() {
    if (this.paused) return;
    const on = this.here.filter(p => p.ws); if (!on.length) return;
    if (this.phase === 'question' && on.every(p => p.answer !== undefined)) { this.reveal(); this.changed(); }
    else if (this.phase === 'reveal' && on.every(p => p.ready)) { this.ask(); this.changed(); }
  }
  play(p, m) {
    if (m.t === 'answer') {
      if (this.phase !== 'question' || m.no !== this.no) refuse('Trop tard pour cette question.');
      if (p.answer !== undefined) refuse('Tu as déjà répondu.');
      const a = cleanAnswer(this.cur, m.a); if (a === undefined) refuse('Réponse invalide.');
      const span = this.s.time * 1000, left = Math.min(span, Math.max(0, this.until - Date.now()));
      p.answer = a; p.ms = Math.round(span - left); p.frac = left / span; return this.poke();
    }
    if (m.t === 'ready') { p.ready = true; return this.poke(); }
    refuse('Action inconnue.');
  }
  reveal() {
    const { q } = this.cur; this.phase = 'reveal';
    for (const p of this.here) {
      if (p.bot) p.frac = between(0.2, 0.3 + p.bot * 0.2);
      const had = !!p.bot || p.answer !== undefined, ok = p.bot ? p.luck : had && !!q.ok(p.answer), gain = ok ? 500 + Math.round(500 * p.frac) : 0;
      if (ok) { p.score += gain; p.right++; }
      p.last = { ok, gain, had, explain: p.bot ? '' : q.explain(had ? p.answer : null) };
      if (!p.bot && (p.ws || had)) { p.j.note({ ok, item: q.item, title: q.title, did: '', best: q.right, memo: q.memo }); this.send(p, { t: 'report', r: this.report(p) }); }
      if (p.ws) this.send(p, { t: 'attempt', a: { item: q.item, answer: had ? p.answer : 'temps', correct: ok, cost: had ? q.cost(p.answer) : null, ms: had ? p.ms : this.s.time * 1000 } });
    }
    this.arm(25000, () => this.ask());
  }
  badge(p) { return { answered: this.phase === 'question' ? !!p.bot || p.answer !== undefined : null, ready: !!p.ready, last: this.phase === 'reveal' && p.last ? { ok: p.last.ok, gain: p.last.gain } : null }; }
  table(me) {
    if (this.phase === 'lobby') return null;
    const base = { no: this.no, of: this.items.length };
    if (this.phase !== 'question' && this.phase !== 'reveal') return base;
    const { q, view } = this.cur, out = { ...base, q: view, answer: me.answer ?? null, answered: me.answer !== undefined };
    if (this.phase === 'reveal') Object.assign(out, { right: q.right, memo: q.memo, title: q.title, good: q.options?.filter(o => q.ok(o.id)).map(o => o.id), you: me.last || null });
    return out;
  }
}

export const makeRoom = (code, game, settings) => new (game === 'quiz' ? QuizRoom : game === 'he' ? HeRoom : game === 'triche' ? TricheRoom : game === 'ardoise' ? ArdoiseRoom : BjRoom)(code, game, settings);
