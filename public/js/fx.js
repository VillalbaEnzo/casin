// Particules : un seul calque pour toute la page, qui ne tourne que lorsqu'il y a quelque chose à dessiner.
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false };
const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), any = a => a[Math.floor(Math.random() * a.length)];
export const CHIPS = { 1: '#e9e2d0', 5: '#c8321f', 25: '#1f8a55', 100: '#17181c', 500: '#6b3fa0', 1000: '#d9a441', 5000: '#2f6fd0', 25000: '#cf4a86' };
let cv, g, list = [], raf = 0, last = 0;
function start() {
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'fx'; cv.ariaHidden = 'true'; document.body.append(cv); g = cv.getContext('2d'); addEventListener('resize', size); size(); }
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
}
function size() { const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0); }
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; g.clearRect(0, 0, innerWidth, innerHeight);
  list = list.filter(p => { p.t += dt; if (p.t < 0) return true; if (p.t >= p.life) { p.end?.(); return false; } g.save(); p.draw(p, dt, p.t / p.life); g.restore(); return true; });
  if (list.length) raf = requestAnimationFrame(loop); else { raf = 0; g.clearRect(0, 0, innerWidth, innerHeight); }
}
const add = p => { if (list.length < 700) list.push({ t: 0, ...p }); };
const move = (p, dt, grav, drag = 0.99) => { p.vy += grav * dt; p.vx *= drag; p.vy *= drag; p.x += p.vx * dt; p.y += p.vy * dt; };

function drawChip(x, y, r, color, squash = 1, rot = 0) {
  g.translate(x, y); g.rotate(rot); g.scale(1, squash);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(0, r * 0.18, r, 0, TAU); g.fill();
  g.fillStyle = color; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
  g.strokeStyle = '#f6efdc'; g.lineWidth = r * 0.26; g.setLineDash([r * 0.42, r * 0.627]); g.beginPath(); g.arc(0, 0, r * 0.86, 0, TAU); g.stroke();
  g.setLineDash([]); g.lineWidth = Math.max(1, r * 0.08); g.strokeStyle = 'rgba(246,239,220,.75)'; g.beginPath(); g.arc(0, 0, r * 0.58, 0, TAU); g.stroke();
}
function coin(p, dt, k) {
  move(p, dt, 900); p.spin += p.vs * dt; const w = Math.abs(Math.cos(p.spin));
  g.globalAlpha = k > 0.8 ? (1 - k) * 5 : 1; g.translate(p.x, p.y); g.rotate(p.tilt); g.scale(Math.max(0.12, w), 1);
  g.fillStyle = w > 0.55 ? '#ffdf80' : '#b97f22'; g.beginPath(); g.arc(0, 0, p.r, 0, TAU); g.fill(); g.lineWidth = p.r * 0.18; g.strokeStyle = '#8d5c12'; g.stroke();
  if (w > 0.8) { g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(-p.r * 0.35, -p.r * 0.35, p.r * 0.2, 0, TAU); g.fill(); }
}
function spark(p, dt, k) { move(p, dt, p.grav ?? 260, 0.965); g.globalAlpha = 1 - k; g.globalCompositeOperation = 'lighter'; g.strokeStyle = p.color; g.lineWidth = p.r; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); g.stroke(); }
function suit(p, dt, k) { move(p, dt, 240, 0.985); p.tilt += p.vs * dt; g.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1; g.translate(p.x, p.y); g.rotate(p.tilt); g.fillStyle = p.color; g.font = `${p.r}px serif`; g.textAlign = 'center'; g.fillText(p.ch + '\uFE0E', 0, p.r / 3); }

const GOLD = ['#ffe9a8', '#ffcf5c', '#ff9d3c', '#fff6dc'];
export const center = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
export function sparks(x, y, n = 26, colors = GOLD, force = 1) { if (calm.matches) return; start(); for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(60, 420) * force; add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: rnd(1.2, 3), color: any(colors), life: rnd(0.4, 1), draw: spark }); } }
export function coins(x, y, n = 18, force = 1) { if (calm.matches) return; start(); for (let i = 0; i < n; i++) { const a = rnd(-Math.PI * 0.85, -Math.PI * 0.15), v = rnd(280, 760) * force; add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(6, 11), spin: rnd(0, TAU), vs: rnd(8, 20), tilt: rnd(-0.5, 0.5), life: rnd(1.1, 1.9), t: -rnd(0, 0.18), draw: coin }); } }
/** Pluie sur tout l'écran : pièces et enseignes. */
export function rain(n = 90) {
  if (calm.matches) return; start();
  for (let i = 0; i < n; i++) {
    const p = { x: rnd(0, innerWidth), y: -30, vx: rnd(-40, 40), vy: rnd(80, 260), t: -rnd(0, 1.5), life: rnd(2, 3) };
    if (i % 3) add({ ...p, r: rnd(7, 13), spin: rnd(0, TAU), vs: rnd(6, 16), tilt: rnd(-0.6, 0.6), draw: coin }); else add({ ...p, r: rnd(20, 34), ch: any('♠♥♦♣'.split('')), color: any(['#fff3d1', '#ff5c43', '#ffcf5c']), tilt: rnd(0, TAU), vs: rnd(-4, 4), draw: suit });
  }
}
/** Décompose un montant en jetons, du plus gros au plus petit. */
export function split(n, max = 6) { const o = []; for (const d of Object.keys(CHIPS).map(Number).sort((a, b) => b - a)) while (n >= d && o.length < max) { o.push(d); n -= d; } return o; }
/** Fait voler des jetons d'un point à un autre. */
export function flyChips(from, to, amount, { delay = 0, onEnd, spread = 12 } = {}) {
  const ds = split(amount); if (!ds.length) ds.push(1);
  if (calm.matches) { onEnd?.(); return; } start();
  ds.forEach((d, i) => {
    const a = { x: from.x + rnd(-spread, spread), y: from.y + rnd(-spread, spread) / 2 }, b = { x: to.x + rnd(-spread, spread) / 2, y: to.y - i * 3 }, up = Math.min(150, Math.hypot(b.x - a.x, b.y - a.y) * 0.3) + 20, turn = rnd(-3, 3);
    add({ life: 0.5, t: -(delay / 1000 + i * 0.05), end: i === ds.length - 1 ? onEnd : null, draw: (_p, _d, k) => { const e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; drawChip(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e - Math.sin(k * Math.PI) * up, 12, CHIPS[d], 0.82, turn * k); } });
  });
}
/** Texte qui s'élève et s'efface. */
export function floatText(x, y, text, cls = '') {
  const s = document.createElement('span'); s.className = 'floating ' + cls; s.textContent = text; s.style.left = x + 'px'; s.style.top = y + 'px'; s.ariaHidden = 'true'; document.body.append(s);
  s.animate(calm.matches ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-90%) scale(1.15)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-110%) scale(1)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%,-190%) scale(.95)', opacity: 0 }], { duration: 1700, easing: 'ease-out' }).onfinish = () => s.remove();
}
/** Grande enseigne au milieu de l'écran. */
export function banner(text, sub = '') {
  document.querySelector('.banner')?.remove(); const b = document.createElement('div'); b.className = 'banner'; b.ariaHidden = 'true';
  const t = document.createElement('b'); t.textContent = text; b.append(t); if (sub) { const i = document.createElement('span'); i.textContent = sub; b.append(i); }
  document.body.append(b); setTimeout(() => b.remove(), 2300);
}
export const shake = el => { if (!calm.matches) el?.animate([0, -7, 6, -4, 3, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 340 }); };
export const clearFx = () => { list = []; document.querySelectorAll('.floating,.banner').forEach(e => e.remove()); };
