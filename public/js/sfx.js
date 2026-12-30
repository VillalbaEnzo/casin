// Sons du casino, fabriqués à la volée : aucun fichier à télécharger.
let ac, out, hiss;
function ctx() {
  if (!ac) {
    ac = new AudioContext(); out = ac.createDynamicsCompressor(); const g = ac.createGain(); g.gain.value = 0.9; out.connect(g).connect(ac.destination);
    hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}
function env(t, vol, dur, attack = 0.002) { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(out); return g; }
function tone(t, f, dur, vol, type = 'sine', to = f, attack) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + dur); o.connect(env(t, vol, dur, attack)); o.start(t); o.stop(t + dur + 0.02); }
function noise(t, dur, vol, freq, to = freq, q = 1, kind = 'bandpass') { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = hiss; f.type = kind; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + dur); s.connect(f).connect(env(t, vol, dur)); s.start(t, Math.random() * 0.8); s.stop(t + dur + 0.02); }
const chip = (t, v = 1) => { const f = 3100 + Math.random() * 900; tone(t, f, 0.05, 0.09 * v, 'triangle'); tone(t, f * 1.52, 0.035, 0.05 * v); noise(t, 0.025, 0.12 * v, 5200, 3800, 2); };
const bell = (t, f, v = 0.1) => { tone(t, f, 0.9, v); tone(t, f * 2.76, 0.4, v * 0.35); tone(t, f * 5.4, 0.16, v * 0.15); };
const chord = (t, fs, dur, v, gap = 0) => fs.forEach((f, i) => { tone(t + i * gap, f, dur, v, 'triangle', f, 0.01); tone(t + i * gap, f * 2, dur * 0.6, v * 0.3); });

const BANK = {
  card: t => { noise(t, 0.075, 0.32, 1800, 5200, 0.8); noise(t + 0.055, 0.03, 0.18, 900, 500, 1); },
  flip: t => { noise(t, 0.05, 0.25, 3000, 6000, 1); noise(t + 0.09, 0.05, 0.3, 1500, 700, 1); },
  shuffle: t => { for (let i = 0; i < 22; i++) noise(t + i * 0.026, 0.022, 0.1 + 0.08 * Math.sin(i / 21 * Math.PI), 2400 + i * 70, 3600, 1.2); noise(t + 0.66, 0.09, 0.25, 1400, 600); },
  chip, chips: t => { for (let i = 0; i < 6; i++) chip(t + i * 0.045 + Math.random() * 0.015, 0.8); },
  rake: t => { noise(t, 0.4, 0.09, 1500, 3000, 0.6); for (let i = 0; i < 9; i++) chip(t + Math.random() * 0.4, 0.55); },
  click: t => { tone(t, 620, 0.05, 0.1, 'triangle', 380); noise(t, 0.02, 0.08, 2600); },
  hover: t => tone(t, 1500, 0.025, 0.018),
  knock: t => { for (const d of [0, 0.13]) { tone(t + d, 170, 0.08, 0.4, 'sine', 90); noise(t + d, 0.03, 0.12, 500); } },
  fold: t => noise(t, 0.2, 0.18, 2600, 700, 0.7),
  turn: t => { bell(t, 784, 0.1); bell(t + 0.12, 1175, 0.08); },
  tick: t => { tone(t, 1050, 0.04, 0.09, 'square'); }, pop: t => tone(t, 420, 0.09, 0.14, 'sine', 900),
  ok: t => { bell(t, 660, 0.09); bell(t + 0.08, 880, 0.09); }, bad: t => { tone(t, 230, 0.16, 0.14, 'triangle', 180); tone(t + 0.1, 175, 0.24, 0.12, 'triangle', 120); },
  lose: t => { tone(t, 330, 0.22, 0.09, 'triangle', 300); tone(t + 0.18, 262, 0.4, 0.09, 'triangle', 220); },
  push: t => { tone(t, 440, 0.12, 0.08, 'triangle'); tone(t + 0.12, 440, 0.16, 0.07, 'triangle'); },
  win: t => { chord(t, [523, 659, 784, 1047], 0.45, 0.09, 0.075); BANK.chips(t + 0.2); },
  jackpot: t => { chord(t, [523, 659, 784, 1047, 1319, 1568], 0.6, 0.09, 0.08); chord(t + 0.6, [1047, 1319, 1568, 2093], 0.9, 0.08); for (let i = 0; i < 26; i++) bell(t + 0.5 + i * 0.055, 1800 + Math.random() * 1700, 0.03); },
  allin: t => { tone(t, 90, 0.8, 0.3, 'sawtooth', 340, 0.3); noise(t, 0.8, 0.12, 300, 4000, 0.7); tone(t + 0.8, 70, 0.5, 0.45, 'sine', 40); BANK.chips(t + 0.8); },
  door: t => { noise(t, 0.5, 0.12, 300, 1600, 0.6); chord(t + 0.1, [392, 494, 587, 784], 0.8, 0.06, 0.09); },
};
/** Joue un son, éventuellement dans `delay` millisecondes. */
export function sound(kind, delay = 0) {
  if (!sound.on || !BANK[kind] || globalThis.document?.hidden) return;
  // Avant le premier geste, le navigateur bloque l'audio : inutile d'empiler des sons qui sortiraient d'un coup.
  if (!ac && !navigator.userActivation?.hasBeenActive) return;
  try { ctx(); BANK[kind](ac.currentTime + 0.005 + delay / 1000); } catch { /* le son reste facultatif */ }
}
sound.on = true;
