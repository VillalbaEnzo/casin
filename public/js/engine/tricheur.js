// Règles du Tricheur, partagées par le navigateur et le serveur. Prix et seuils en « mises » : la mise minimum de la table.
export const HANDS = 15, PACK_HANDS = 2, START_BOX = 2, QUOTA = 6, FAIL_BONUS = 4;
/** Trois triches sont tirées au sort à chaque main, et ne s'achètent que pendant la distribution. */
export const OFFER = 3;
export const CHEATS = {
  oeil: { name: 'Coup d’œil', price: 1, text: 'Vois ta prochaine carte' },
  espion: { name: 'Espion', price: 1, text: 'Vois la carte du croupier' },
  defausse: { name: 'Défausse', price: 1, text: 'Change ta carte cachée' },
  echange: { name: 'Vol', price: 2, text: 'Échange ta carte cachée' },
  croupier: { name: 'Piège', price: 3, text: 'Le croupier a une mauvaise carte' },
  manche: { name: 'Dans la manche', price: 4, text: 'Choisis ta prochaine carte' },
  // `aim` : se joue contre un joueur, à désigner.
  poisse: { name: 'Poisse', price: 2, aim: true, text: 'Donne-lui une mauvaise carte', ask: 'À qui portes-tu la poisse ?' },
  banane: { name: 'Peau de banane', price: 2, aim: true, text: 'S’il tire, il glisse', ask: 'Qui va glisser ?' },
  preuve: { name: 'Fausse preuve', price: 2, aim: true, text: 'Cache un doublon chez lui', ask: 'Qui fais-tu accuser ?' },
};
export const canStart = (all, people) => all >= 4 && people >= 3;
/** Majorité absolue. */
export const votesNeeded = voters => Math.floor(voters / 2) + 1;
