// Animation des cartes à travers les redessins : chaque carte garde son heure de départ,
// donc une vue redessinée au milieu d'une donne reprend l'animation là où elle en était.
import { card, back, rank13, sound } from './util.js';
const LAST = 520;
export function dealing(step = 125) {
  let born = new Map(), next = born, now = 0, at = 0;
  const reg = (key, c, gap) => {
    const id = c ? `${key}:${c.r}.${c.s}` : key + '?'; let b = next.get(id) || born.get(id);
    if (!b) { const flip = !!c && born.has(key + '?'); at = Math.max(at, now); b = { t: at, flip }; sound(flip ? 'flip' : 'card', at - now); at += gap ?? step; }
    next.set(id, b); return b;
  };
  return {
    /** `fresh` : nouvelle main, toutes les cartes sont redistribuées. */
    begin(fresh) { now = performance.now(); at = now; if (fresh) born = new Map(); next = new Map(); },
    /** Fixe l'ordre d'arrivée sans rien dessiner. */
    prime(list) { for (const [key, c] of list) if (c !== undefined) reg(key, c); },
    face(key, c, { conv = false, gap, cls = '' } = {}) {
      const b = reg(key, c, gap), still = now - b.t > LAST, k = `${cls} ${still ? 'still' : b.flip ? 'flip' : ''}`, style = still ? '' : `animation-delay:${Math.round(b.t - now)}ms`;
      return c ? card(conv ? rank13(c.r) : c.r, c.s, k, style) : back(k, style);
    },
    /** Termine le dessin. Renvoie le temps restant avant que la dernière carte soit posée. */
    end() { born = next; return at > now ? at - now + 260 : 0; },
  };
}
