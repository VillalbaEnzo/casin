// L'avantage de la maison : combien chaque mise coûte en moyenne, en % de la mise.
export const BETS = {
  vp: { game: 'Vidéo poker', name: 'Valets ou mieux 9/6, bien joué', edge: 0.46, why: 'L’un des meilleurs paris de la salle, à deux conditions : la bonne table de gains et la bonne stratégie.' },
  bjbasic: { game: 'Blackjack', name: 'Stratégie de base, payé 3 pour 2', edge: 0.5, approx: true, why: 'Environ 0,5 % selon les règles. C’est tout l’intérêt d’apprendre la table.' },
  bank: { game: 'Baccara', name: 'Miser sur Banque', edge: 1.06, why: 'Même après la commission de 5 %, Banque reste la mise la moins chère du baccara.' },
  player: { game: 'Baccara', name: 'Miser sur Joueur', edge: 1.24, why: 'À peine plus cher que Banque, et sans commission.' },
  partage: { game: 'Roulette française', name: 'Rouge/Noir avec partage', edge: 1.35, why: 'Quand le zéro sort, tu récupères la moitié de ta mise. L’avantage de la maison est divisé par deux.' },
  pass: { game: 'Craps', name: 'Pass line', edge: 1.41, why: 'La mise de base du craps, et l’une des plus honnêtes.' },
  bj65: { game: 'Blackjack', name: 'Stratégie de base, payé 6 pour 5', edge: 1.9, approx: true, why: 'Payer 6 pour 5 au lieu de 3 pour 2 ajoute environ 1,4 % à l’avantage de la maison. Une petite ligne sur le tapis qui change tout.' },
  bjfeel: { game: 'Blackjack', name: 'Jouer au feeling', edge: 2, approx: true, why: 'L’ordre de grandeur admis pour un joueur moyen. Quatre fois plus cher qu’avec la stratégie de base.' },
  zero: { game: 'Roulette à un zéro', name: 'Un numéro plein', edge: 2.7, why: '37 cases, payé comme s’il y en avait 36. Toutes les mises y coûtent 2,70 %, hors règle du partage.' },
  dzero: { game: 'Roulette américaine', name: 'Rouge/Noir', edge: 5.26, why: 'Le double zéro double presque l’addition. À fuir si une roulette à un seul zéro est disponible.' },
  insure: { game: 'Blackjack', name: 'L’assurance', edge: 7.4, approx: true, why: 'Présentée comme une protection, c’est un pari séparé, et mauvais : il paie 2 pour 1 alors que le 10 n’arrive même pas une fois sur trois.' },
  slots: { game: 'Machine à sous', name: 'Une machine typique', edge: 10, approx: true, why: 'Le taux varie d’une machine à l’autre et n’est presque jamais affiché. Et surtout, on y joue plusieurs centaines de coups par heure.' },
  tie: { game: 'Baccara', name: 'Miser sur Égalité', edge: 14.36, why: 'Payé 8 pour 1, mais l’égalité ne sort qu’une fois sur dix environ.' },
  seven: { game: 'Craps', name: 'Any seven', edge: 16.67, why: 'Payé 4 pour 1 pour un événement à 1 chance sur 6. La mise la plus chère du tapis.' },
};
export const MYTHS = {
  due: { q: 'Le rouge vient de sortir 8 fois de suite. Le noir est maintenant plus probable.', a: false, why: 'La bille n’a pas de mémoire. Le noir garde exactement 18 chances sur 37. C’est l’erreur du joueur, la plus répandue de toutes.' },
  marti: { q: 'Doubler sa mise après chaque perte finit par battre la maison.', a: false, why: 'La martingale échange beaucoup de petits gains contre une perte énorme et rare. L’avantage de la maison ne bouge pas d’un millième.' },
  hot: { q: 'Une machine à sous qui n’a pas payé depuis longtemps est « prête à payer ».', a: false, why: 'Chaque tour est tiré au hasard, indépendamment des précédents. Une machine n’est jamais « due ».' },
  bad: { q: 'Un mauvais joueur à la table de blackjack fait perdre les autres sur la durée.', a: false, why: 'Il change l’ordre des cartes, mais aussi souvent en ta faveur qu’en ta défaveur. En moyenne : aucun effet.' },
  result: { q: 'On peut prendre la bonne décision et perdre quand même.', a: true, why: 'C’est même très fréquent. Une décision se juge sur sa moyenne, jamais sur un seul coup.' },
  short: { q: 'Moins on joue longtemps, moins on perd en moyenne.', a: true, why: 'Perte moyenne = mise × nombre de coups × avantage. Réduire le nombre de coups réduit l’addition.' },
  poker: { q: 'Au poker, on affronte les autres joueurs, pas la maison.', a: true, why: 'La maison prélève une commission (le rake). Il faut donc être meilleur que ses adversaires, et assez pour couvrir ce prélèvement.' },
  basic: { q: 'La stratégie de base parfaite rend le blackjack gagnant sur la durée.', a: false, why: 'Elle réduit l’avantage de la maison à environ 0,5 %, sans l’inverser. Tu perds plus lentement, mais tu perds en moyenne.' },
};
export const COSTS = { ch_bj: ['bjbasic', 70], ch_ro: ['zero', 35], ch_sl: ['slots', 500], ch_us: ['dzero', 35] };
export const hourly = (edge, bet, hands) => edge / 100 * bet * hands;
/** Martingale sur Rouge, roulette à un zéro. Trajectoire de la cagnotte. */
export function martingale({ bank = 1000, bet = 10, spins = 200, max = 1000 } = {}, rng = Math.random) {
  const path = [bank]; let b = bank, m = bet, bust = false;
  for (let i = 0; i < spins; i++) {
    if (m > b || m > max) { if (b < bet) { bust = true; break; } m = bet; } // impossible de doubler : la série est perdue
    if (rng() * 37 < 18) { b += m; m = bet; } else { b -= m; m *= 2; }
    path.push(b);
  }
  return { path, end: b, bust };
}
