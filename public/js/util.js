import { sound } from './sfx.js';
import { rain } from './fx.js';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const nf = (n, d = 0) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 }).format(n).replace('-', '−');
export const signed = (n, d = 0) => (n > 0 ? '+' : '') + nf(n, d);
export const plural = (n, one, many = one + 's') => `${nf(n)} ${Math.abs(n) >= 2 ? many : one}`;
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false }; // ce fichier sert aussi côté serveur

// ---------- Cartes ----------
const SUITS = ['♠', '♥', '♦', '♣'], SUIT_NAMES = ['pique', 'cœur', 'carreau', 'trèfle'];
const NAMES = { 1: 'A', 11: 'V', 12: 'D', 13: 'R' }, LONG = { 1: 'As', 11: 'Valet', 12: 'Dame', 13: 'Roi' };
/** r : 1 (As) à 13 (Roi) ; s : 0 pique, 1 cœur, 2 carreau, 3 trèfle */
export function card(r, s, cls = '', style = '') {
  const n = NAMES[r] || r;
  return `<span class="card ${s === 1 || s === 2 ? 'red' : ''} ${cls}" ${style && `style="${style}"`} role="img" aria-label="${LONG[r] || r} de ${SUIT_NAMES[s]}"><i>${n}<small>${SUITS[s]}\uFE0E</small></i><b>${SUITS[s]}\uFE0E</b></span>`;
}
export const back = (cls = '', style = '') => `<span class="card back ${cls}" ${style && `style="${style}"`} role="img" aria-label="Carte cachée"></span>`;
/** Valeur de blackjack (2..11) vers une carte concrète. */
export const bjCard = v => ({ r: v === 11 ? 1 : v === 10 ? pick([10, 11, 12, 13]) : v, s: Math.floor(Math.random() * 4) });
/** Rang 0 (2) à 12 (As) vers 1..13. */
export const rank13 = r => (r === 12 ? 1 : r + 2);

// ---------- Retour sensoriel ----------
export { sound };
/** Pluie de pièces, réservée aux vrais accomplissements. */
export function celebrate() { sound('jackpot'); rain(); }
export function toast(html, ms = 4200) {
  const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = html;
  $('#toasts').append(t); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove(); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, ms);
}
export const meter = (v, label) => `<span class="meter" role="img" aria-label="${esc(label || Math.round(v * 100) + ' %')}"><i style="width:${Math.max(0, Math.min(1, v)) * 100}%"></i></span>`;
