// L'ardoise, règles partagées par le navigateur et le serveur : on mise des gorgées, notées puis réglées plus tard.
/** Cartes du bar : une à chaque main gagnée en ayant bien joué. `aim` : il faut désigner un joueur. */
export const BAR = {
  tournee: { name: 'Tournée', text: '+1 pour tout le monde, toi compris' },
  partage: { name: 'Note partagée', aim: true, text: 'Donne la moitié de ton ardoise', ask: 'Avec qui partages-tu ?' },
  pourboire: { name: 'Pourboire', aim: true, text: 'Refile 2 gorgées de ton ardoise', ask: 'À qui les refiles-tu ?' },
  surprise: { name: 'Addition surprise', text: 'L’addition tombe tout de suite' },
  credit: { name: 'Crédit', text: 'Saute une addition, la suivante monte d’une gorgée' },
  videur: { name: 'Videur', text: 'Personne ne te vise jusqu’à l’addition' },
  quitte: { name: 'Quitte ou double', text: 'Prochaine main : ardoise effacée, ou doublée' },
  eau: { name: 'Verre d’eau', text: 'Efface 2 gorgées, et bois de l’eau' },
};
/** Gorgées refilées par un pourboire, et effacées par un verre d'eau. */
export const TIP = 2;
/** Mains à jouer avant qu'une addition surprise puisse sortir : sans ce délai, une grande table réglerait 50 % de plus. */
export const EARLY = 3;
