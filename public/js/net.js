// Liaison temps réel avec les tables. Se reconnecte seule et reprend la place du joueur.
const KEY = 'casin:place:';
/** La place vit dans l'onglet ; une copie dans le navigateur permet de la reprendre après fermeture (sauf pour un invité). */
export const seats = {
  get: code => sessionStorage.getItem(KEY + code),
  save(code, token, name, keep = true) { sessionStorage.setItem(KEY + code, token); if (keep) localStorage.setItem(KEY + code, JSON.stringify({ token, name })); },
  old(code) { try { return JSON.parse(localStorage.getItem(KEY + code)); } catch { return null; } },
  drop(code) { const t = sessionStorage.getItem(KEY + code); sessionStorage.removeItem(KEY + code); if (!t || this.old(code)?.token === t) localStorage.removeItem(KEY + code); },
};
export const net = {
  on: null, ws: null, code: null, waits: new Map(), n: 0, tries: 0,
  open() {
    if (this.ws && this.ws.readyState <= 1) return this.opening;
    const ws = (this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`));
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.re !== undefined) { const w = this.waits.get(m.re); this.waits.delete(m.re); if (w) m.error ? w[1](new Error(m.error)) : w[0](m.data); } else this.on?.(m);
    };
    this.opening = new Promise((ok, ko) => {
      ws.onopen = () => { this.tries = 0; ok(); };
      ws.onclose = () => {
        const err = new Error('Le service de jeu ne répond pas. Réessaie dans un instant.'); err.offline = true; ko(err);
        if (this.ws !== ws) return;
        this.ws = null; this.waits.forEach(w => w[1](err)); this.waits.clear();
        if (this.code) { this.on?.({ t: 'offline' }); clearTimeout(this.again); this.again = setTimeout(() => this.resume().catch(() => {}), Math.min(8000, 500 * 2 ** this.tries++)); }
      };
    });
    this.opening.catch(() => {}); return this.opening;
  },
  async call(t, data = {}) {
    await this.open(); const re = ++this.n;
    return new Promise((ok, ko) => { this.waits.set(re, [ok, ko]); this.ws.send(JSON.stringify({ ...data, t, re })); });
  },
  async resume() {
    const code = this.code, token = seats.get(code);
    try { return await this.call('resume', { code, token }); }
    catch (e) { if (!e.offline && this.code === code) { seats.drop(code); this.on?.({ t: 'lost', text: e.message }); } throw e; }
  },
  close() { this.code = null; this.on = null; clearTimeout(this.again); const ws = this.ws; this.ws = null; ws?.close(); },
};
