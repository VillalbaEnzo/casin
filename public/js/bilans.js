// Derniers bilans de table, gardés dans l'onglet pour survivre à un rechargement.
const KEY = 'casin:bilan:';
export const bilans = {
  get(code) { try { return JSON.parse(sessionStorage.getItem(KEY + code)); } catch { return null; } },
  save(code, r) { sessionStorage.setItem(KEY + code, JSON.stringify(r)); },
  clear() { Object.keys(sessionStorage).filter(k => k.startsWith(KEY)).forEach(k => sessionStorage.removeItem(k)); },
  /** Y a-t-il quelque chose à raconter ? */
  worth: r => !!r && (r.hands > 0 || r.dec > 0),
};
