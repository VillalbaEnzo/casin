# Casin en soirée : cahier d'idées

Jeu destiné à des adultes.

**La règle du projet.** On joue à de vrais jeux de casino, avec leurs vraies règles, et on apprend les meilleurs coups. Une idée est retenue si elle passe ces trois questions :

1. Est-ce toujours du blackjack ou du hold'em, joué normalement ?
2. Le meilleur coup du tableau reste-t-il le meilleur coup à jouer ?
3. Le bilan de fin de table a-t-il toujours un sens ?

Ce qui peut changer, c'est **ce que l'on mise** et **ce qui se passe autour des cartes**. Trois modes :

1. [La Pioche](#1-la-pioche) : on mise des cartes action, vérité et pouvoir.
2. [L'ardoise](#2-lardoise) : on mise des gorgées.
3. [Le Tricheur](#3-le-tricheur-au-blackjack) : un joueur s'enrichit en secret et achète des triches.
4. [Bien jouer doit payer](#4-bien-jouer-doit-payer) : le lien avec l'entraînement.
5. [Ce qu'il faut construire](#5-ce-quil-faut-construire)

Les chiffres viennent de parties simulées, résumées en [annexe](#annexe--les-calculs).

---

## 1. La Pioche

### En une phrase

Tu mises des cartes secrètes de ta main : si tu gagnes, tu les infliges aux autres ; si tu perds, c'est le croupier qui t'en donne.

### Le problème à régler d'abord

Si 6 joueurs misent 2 cartes chacun à chaque main, il tombe **11 gages par tour**. À 35 secondes le gage, on attend plus de 6 minutes entre deux mains. Le jeu meurt au deuxième tour.

**Solution : le jeton d'enjeu.** Tout le monde joue chaque main normalement, avec des jetons. Mais à chaque main, le croupier pose un jeton lumineux devant **deux joueurs** : ceux-là misent aussi des cartes. On descend à 3 ou 4 gages par main, soit un tour d'environ 3 minutes, et personne ne cesse de jouer au blackjack.

### Le paquet de 100 cartes

| Type | Nombre | Rôle |
|---|---|---|
| Action | 35 | À faire |
| Vérité | 35 | À dire |
| Pouvoir | 30 | Se défendre, attaquer, jouer avec le temps |

Toutes ont le même dos. Personne ne sait ce que tu tiens, ni ce que tu mises.

### Un tour, pas à pas

1. **Le jeton d'enjeu** désigne deux joueurs, à tour de rôle.
2. **La mise.** Tous misent leurs jetons. Les deux désignés posent en plus de 1 à 3 cartes de leur main, face cachée.
3. **La main** de blackjack se joue, avec les règles habituelles.
4. **Le règlement**, pour les deux désignés :
   - *Gagné* : tu donnes tes cartes misées à qui tu veux, une par une.
   - *Perdu* : tes cartes retournent dans la pioche, et le croupier t'inflige autant de gages tirés au hasard.
   - *Égalité* : tu reprends ta mise.
5. **Les gages** se révèlent un par un. Après chaque carte, 5 secondes pour réagir avec un pouvoir.
6. **Fin du tour.** Trois bonnes décisions de suite selon le tableau font piocher une carte. Tout le monde remonte à 5 cartes et peut en défausser une.

**Coups de blackjack.** Un blackjack te laisse donner tes cartes *et* en voler une. Doubler ajoute une carte à la mise. Séparer oblige à viser deux personnes différentes. Abandonner te fait subir la moitié de ta mise, arrondie au-dessus.

### Les cartes pouvoir

**Mon avis : oui, il en faut.** Elles donnent une raison de surveiller la partie quand ce n'est pas ton tour. Le piège, c'est la défense qui annule : si chacun a un bouclier, il ne se passe plus rien. D'où la règle qui tient tout le système :

> **Une défense n'annule jamais un gage. Elle le déplace, le transforme ou le partage.** Seul le Joker annule, et il n'y en a qu'un.

**Défense (13 cartes)**

| Carte | Effet | Exemplaires |
|---|---|---|
| **Miroir** | Le gage repart chez celui qui te l'a donné. S'il vient du croupier, tu désignes un autre joueur. | 2 |
| **Ricochet** | Le gage file chez ton voisin de gauche, qui peut lui aussi réagir. | 2 |
| **Traducteur** | L'action devient une vérité, ou l'inverse. On retire une carte de l'autre type. | 3 |
| **Duo** | Celui qui t'a visé fait le gage avec toi. | 3 |
| **Assurance** | À jouer avant la main : si tu perds, tu ne reçois que la moitié des gages, arrondie au-dessous. | 2 |
| **Joker** | Annule le gage. Tu montres ta main à toute la table. | 1 |

**Attaque (11 cartes)**

| Carte | Effet | Exemplaires |
|---|---|---|
| **Huissier** | Tu voles une carte au hasard dans la main d'un joueur. | 3 |
| **Surenchère** | Le gage monte d'un niveau d'intensité, sans dépasser la limite du receveur. | 2 |
| **Mégaphone** | La table ajoute un détail au gage : avec un accent, debout sur une chaise, en alexandrins. | 3 |
| **Radar** | Tu regardes en secret deux cartes d'un joueur. | 2 |
| **Gel** | Un joueur ne peut plus utiliser de pouvoir jusqu'à la fin du tour suivant. | 1 |

**Chrono (6 cartes)**

| Carte | Effet | Exemplaires |
|---|---|---|
| **Sablier** | Le temps du gage est divisé par deux. Raté : tu pioches un gage de plus. | 3 |
| **Rafale** | Tous les joueurs répondent à la même vérité, 5 secondes chacun. | 1 |
| **Sursis** | Tu gardes le gage pour plus tard. Tu devras le faire avant la fin de la partie, au moment choisi par celui qui te l'a donné. | 2 |

**Aucun pouvoir ne touche aux cartes du blackjack.** J'avais prévu de voir la prochaine carte ou de faire rejouer le croupier : je les retire. Le meilleur coup du tableau ne serait plus le bon, et le bilan n'aurait plus de sens. Tricher avec les cartes, c'est le rôle du Tricheur.

**Règles d'usage**

- Une attaque et une défense au maximum par gage. Sinon les ripostes n'en finissent pas.
- Un pouvoir misé se donne comme les autres cartes : tu offres alors un **cadeau** à ta cible. Miser un pouvoir est donc un bluff, qui peut te revenir dans la figure.
- Le croupier n'inflige que des actions et des vérités. S'il tire un pouvoir, il passe à la carte suivante.

**Les combinaisons qu'on espère voir**

- *Radar* puis *Huissier* : tu repères la carte qui te fait peur, puis tu tentes de la voler.
- *Mégaphone* sur un gage que l'autre renvoie avec *Miroir* : ton détail ridicule est pour toi.
- *Sursis* qui dort depuis une heure, réclamé au pire moment.
- *Duo* joué contre celui qui a le plus à perdre à faire ce gage.

### Le bluff en donnant

Quand tu donnes une carte, tu l'annonces : « vérité, rien de méchant ». Le receveur a deux choix :

- **Il accepte.** Il la retourne et la fait.
- **Il dit « menteur ».** On retourne la carte. S'il a raison, elle est pour toi. S'il a tort, il la fait et en pioche une deuxième.

### L'intensité

| Niveau | Ton |
|---|---|
| 1. Tranquille | On se découvre, on se ridiculise gentiment |
| 2. Taquin | Dossiers, téléphone, petites hontes |
| 3. Osé | Attirance, ex, séduction |
| 4. Sans filtre | Tout le reste |

L'hôte choisit le niveau de la table. Les cartes montent toutes seules au fil de la soirée : on démarre un niveau plus bas, et on atteint le maximum au bout d'une demi-heure.

Chacun peut fixer en privé un plafond plus bas pour lui : l'application remplace alors la carte sans le dire. **Passer** reste possible, mais ça se paie : deux gages au tour suivant, ou un pouvoir donné à celui qui t'a visé. Le coût fait partie du jeu, et il permet justement d'écrire des cartes sans se retenir.

### Exemples de cartes

**Tranquille**
- Action : imite un joueur jusqu'à ce que quelqu'un le reconnaisse.
- Action : parle comme un croupier de Las Vegas jusqu'à ton prochain tour.
- Action : vends-nous l'objet le plus proche de toi en 30 secondes.
- Vérité : quel est le mensonge que tu racontes le plus souvent ?
- Vérité : qui ici survivrait le moins longtemps sur une île ?

**Taquin**
- Action : laisse ton voisin de droite écrire un message à la personne de ton choix. Tu l'envoies.
- Action : montre la septième photo de ta galerie et explique-la.
- Action : appelle quelqu'un et chante-lui joyeux anniversaire. Ce n'est pas son anniversaire.
- Vérité : quelle est la dernière recherche dont tu n'es pas fier ?
- Vérité : classe les joueurs, de celui à qui tu prêterais ta voiture à celui à qui tu ne confierais pas une plante.

**Osé**
- Action : fais ton meilleur numéro de drague à la personne en face de toi.
- Action : lis à voix haute le dernier message un peu chaud que tu as envoyé.
- Action : décris ton type idéal, pendant que les autres devinent s'il est dans la pièce.
- Vérité : avec qui ici serais-tu parti en week-end, si tu n'avais aucun compte à rendre ?
- Vérité : quel est le pire râteau de ta vie, avec les détails ?

**Sans filtre**
- Action : retire un vêtement, au choix de celui qui t'a visé. Chaussettes acceptées, une fois.
- Action : embrasse la personne de ton choix, si elle est d'accord. Sinon, c'est elle qui choisit ton gage.
- Vérité : raconte ta pire nuit avec quelqu'un. Pas de nom, tout le reste.
- Vérité : quel fantasme n'as-tu jamais avoué à un partenaire ?
- Vérité : as-tu déjà trompé, ou failli ? Qu'est-ce qui t'a fait basculer ?

**Cartes maison.** Avant de commencer, chacun écrit 3 cartes, mélangées sans nom d'auteur. Ce sont toujours les meilleures : elles connaissent vos dossiers.

### Un tour raconté

> Le jeton d'enjeu est devant Léa et Tom. Léa mise 3 cartes, Tom une seule. Sam trouve Léa bien sûre d'elle et joue *Radar* : il voit deux vérités niveau 4 dans sa main.
>
> Léa a 18, Tom saute, le croupier s'arrête à 17. Léa gagne et donne sa première carte à Sam : « une petite action, tranquille ». Sam sait que c'est faux : « menteur ». La carte revient à Léa. Elle joue *Duo*, puisque c'est lui qui la vise maintenant. Ils répondent tous les deux.
>
> Tom, lui, reçoit un gage du croupier : appeler quelqu'un et chanter. Une main s'ouvre : *Sablier*. Il a 15 secondes.

### Version hold'em

Sans doute la plus forte, mais à faire en second. Les mains se jouent normalement, en jetons.

- En plus des jetons, chacun peut glisser une carte dans le pot à chaque relance, 3 au maximum.
- Se coucher : tes cartes restent dans le pot, mais tu es à l'abri.
- Le gagnant regarde les cartes du pot, en choisit **3**, et les distribue à ceux qui sont allés jusqu'au bout. Le reste part à la défausse.
- Bluffer devient délicieux : tu fais fuir les autres avec des cartes qu'ils imaginent terribles.

---

## 2. L'ardoise

**État : jouable au blackjack, cartes du bar comprises.** Le hold'em reste à faire.

Le blackjack et le hold'em ne changent pas : seule la monnaie change. On mise 2 ou 4 gorgées au lieu de jetons, ou de 1 à 5 si l'abandon est coupé.

**Le rythme.** Bues au fur et à mesure, elles donneraient 55 gorgées par personne et par heure, soit 4 ou 5 bières. D'où l'ardoise : on note tout, et on règle plus tard. L'hôte peut régler ce rythme : une addition toutes les 4 à 12 mains, de 1 à 4 gorgées au plus. Chacun met ce qu'il veut dans son verre.

**Au blackjack**

- Perdu : ta mise va sur ton ardoise. Gagné : tu **effaces** ta mise de ton ardoise, ou tu **l'envoies** sur celle d'un autre.
- Toutes les 5 mains, le croupier **présente l'addition** : 3 gorgées au maximum, le reste est effacé. Cela donne 14 à 16 gorgées par heure.
- **Blackjack** : tu effaces toute ton ardoise, et tu dois distribuer la moitié de ta mise aux autres, une gorgée à la fois. La moitié d'une mise impaire est arrondie au-dessus. Sans choix à temps, elles partent au hasard.
- **Doubler** double la mise. **Séparer** permet de viser deux personnes. **Abandonner** te coûte la moitié de ta mise. Quand l'abandon est activé, on mise donc deux par deux. **Le croupier saute** : tout le monde efface 1.

**Au hold'em**

- Chacun reçoit 20 jetons, et chaque jeton vaut une gorgée. Les mises se font normalement.
- À l'addition, toutes les 10 mains, on compte : les trois plus petits tapis règlent 3, 2 et 1. Le plus gros tapis en distribue 3.
- Se coucher coûte donc très peu, et un gros bluff peut renverser l'addition.

**Et si tu veux un jeu de cartes.** Un vrai paquet « bar » s'ajoute à l'ardoise, sans toucher au blackjack. Tu tires une carte **quand tu gagnes une main en ayant bien joué**. Elle se joue tout de suite, ou se perd :

| Carte | Effet |
|---|---|
| **Tournée** | Tu ajoutes 1 gorgée sur l'ardoise de chacun, toi compris. |
| **Note partagée** | Ton ardoise est coupée en deux avec le joueur de ton choix. |
| **Pourboire** | Tu passes 2 gorgées de ton ardoise à quelqu'un. |
| **Addition surprise** | L'addition tombe à la fin de la main. Ne sort qu'à partir de la 3e main après une addition. |
| **Crédit** | Tu sautes la prochaine addition, mais la suivante monte à 4. |
| **Videur** | Personne ne peut viser ton ardoise jusqu'à la prochaine addition. |
| **Quitte ou double** | À ta prochaine main, ton ardoise est effacée si tu gagnes, doublée si tu perds, en plus de ta mise. Même plafond à l'addition. |
| **Verre d'eau** | Tu effaces 2 gorgées, et tu bois vraiment un verre d'eau. |

---

## 3. Le Tricheur (au blackjack)

*4 à 6 joueurs, dont 3 humains au moins. 15 mains, environ 25 minutes.*

**Codé** : les règles ci-dessous, avec 9 triches. Restent à faire : le registre, la Caméra et les variantes.

### L'idée

Tout le monde joue un blackjack normal, chacun pour soi, avec ses jetons. Mais l'un de vous travaille pour lui-même : il a une **caisse noire**. À chaque main qu'il gagne, la maison lui verse une deuxième fois son gain, en secret. Personne ne le voit : son tapis affiché monte normalement.

Avec cette caisse, il **achète des triches**.

- **Le but du tricheur** : ne pas être démasqué, **et** avoir dépensé au moins 6 mises en triches (3 échanges, par exemple).
- **Le but des autres** : le démasquer par un vote.

Le plus gros tapis ne compte plus pour gagner. Sinon, il suffisait de voter contre le plus riche : le tricheur ne gagnait presque jamais (0 à 1 % des parties simulées).

Il n'a donc **jamais besoin de mal jouer**. Au contraire : mieux il joue, plus il gagne, plus il peut tricher. Et les autres ont intérêt à connaître le tableau pour repérer ce qui cloche.

### Ce qu'il faut changer au blackjack

Presque rien, et rien d'inventé :

- **Une carte cachée par joueur.** Ta première carte est visible de toi seul, la seconde de tous. Au vrai blackjack distribué à la main, les cartes des joueurs sont aussi données face cachée.
- **Un seul jeu de 52 cartes**, rebattu toutes les 2 mains. Cela existe aussi, et c'est essentiel pour l'enquête : dans un seul jeu, il n'y a qu'un roi de pique.

**Le tableau avec un seul jeu.** Calcul fait : 14 à 16 cases limites changent selon les règles, pour 0,06 mise d'écart au plus. Le tableau habituel reste la référence, et le bilan accepte aussi le coup propre au jeu unique (11 contre as doublé, par exemple).

### La caisse noire

- Elle démarre à **2 mises**, pour que le tricheur ait de quoi s'amuser même s'il perd ses premières mains.
- Elle reçoit une copie de chaque gain. Miser gros la remplit donc plus vite, mais une grosse mise juste avant une triche se remarque. La mise maximum est limitée à 10 fois le minimum, et vaut 5 fois par défaut.
- Les prix sont en « mises » (la mise minimum de la table).

### Les triches

**Le moment de triche.** Une fois les cartes distribuées, la table s'assombrit et chacun voit ses cartes en grand. Le tricheur y découvre **3 triches tirées au hasard parmi 9**, sous forme de cartes. À la main suivante, le tirage recommence : la même peut revenir. Les autres notent leurs soupçons pendant ce temps.

La main commence quand tous les humains sont prêts, ou après 30 secondes (réglable de 10 à 90). Comme il faut attendre tout le monde, la durée ne trahit pas le tricheur.

| Triche | Prix | Effet | La trace laissée |
|---|---|---|---|
| **Coup d'œil** | 1 | À son tour, il voit la prochaine carte. | Une erreur qui paie saute aux yeux. |
| **Espion** | 1 | Il voit la carte cachée du croupier. | Des choix étranges, mais justes. |
| **Défausse** | 1 | Il change sa carte cachée contre une carte du paquet. | Aucune. |
| **Vol** | 2 | Il échange sa carte cachée contre celle d'un joueur. | Aucune sur le moment. |
| **Piège** | 3 | Le croupier reçoit une mauvaise carte cachée. | Toute la table en profite, et la cagnotte monte plus vite. |
| **Dans la manche** | 4 | Il choisit la prochaine carte qu'il tire. | La carte est en trop : si l'original sort aussi, il y a **deux fois la même**. |
| **Poisse** | 2 | Un joueur reçoit une mauvaise carte cachée. | Aucune sur le moment. |
| **Peau de banane** | 2 | Si le joueur visé tire, il reçoit la pire carte du paquet. | Une malchance suspecte. Perdue s'il ne tire pas. |
| **Fausse preuve** | 2 | Un joueur reçoit le double d'une carte visible sur la table. | Un doublon, chez un innocent. |

Les trois dernières, en violet, visent un joueur. Un doublon ne prouve donc plus rien à lui seul : il peut désigner le tricheur ou sa victime.

Pas encore codé : le **Sabot pipé** (les 10 et les as sortent plus ou moins souvent).

**L'annonce du rôle.** Au début de la partie, un plein écran dit à chacun s'il est tricheur ou honnête, après deux secondes pour cacher son téléphone.

**Ce que valent tes idées, une fois simulées**

- **L'échange de carte est la meilleure.** Il gagne 60 % de ces mains, contre 43 % normalement. Et il ne se voit dans aucun coup joué.
- **Changer une carte de la pioche** est la plus puissante : 80 % de mains gagnées. D'où son prix élevé.
- **Modifier les probabilités** ne lui rapporte presque rien : tout le monde en profite ou en souffre autant que lui. Je la garde pas chère, comme diversion. Elle devient bonne s'il mise gros en sachant que la main sera riche.

**Comment le vol reste invisible.** Chacun ne découvre sa carte cachée qu'à la fin du moment de triche : quand la victime la voit, l'échange est déjà fait. Le tricheur voit les cartes des autres avant de payer.

**La carte dans la manche est adoucie.** Elle est choisie parmi celles qui restent dans le paquet : le doublon n'apparaît que si l'original sort ensuite, avant le prochain mélange.

### Les indices

Le tricheur doit laisser assez de traces pour qu'on puisse l'attraper, mais jamais une preuve directe.

1. **Le doublon.** À 5 joueurs, une carte ajoutée est trahie par son original environ **deux fois sur trois**. Encore faut-il que quelqu'un le remarque : les cartes déjà sorties ne sont pas rappelées à l'écran. On apprend à suivre le paquet, comme un compteur.
2. **L'erreur qui paie.** Quelqu'un joue contre le tableau, et ça marche. Une fois, c'est de la chance. Trois fois, c'est une piste.
3. **Le registre.** Toutes les 5 mains, le croupier affiche pour chacun l'écart entre ses gains et ce que ses décisions auraient dû rapporter. Un gros écart, c'est un veinard ou un tricheur.
4. **La Caméra.** Le meilleur joueur des 5 dernières mains, **selon le tableau**, choisit une main passée. L'application répond : « une triche a eu lieu » ou « rien à signaler », sans dire qui.

L'erreur qui paie et la Caméra récompensent ceux qui connaissent les bons coups, et le doublon ceux qui suivent les cartes. C'est ce qui relie ce mode au reste de l'application.

### La cagnotte et les votes

- **La cagnotte.** Chaque main gagnée y ajoute le gain, avec 2 mises au plus par joueur et par main. Les gains du tricheur comptent aussi : si elle ne bougeait pas quand il gagne, on le repérerait tout de suite.
- **Le premier vote** s'ouvre quand elle atteint 5 mises par joueur (réglable de 2 à 12), vers la main 7 en général.
- **Le vote final** a lieu après la main 15.
- Un vote est secret, dure 45 secondes et propose « personne ». Il faut la majorité absolue. Les bots ne votent pas et ne peuvent pas être accusés.
- **Juste** : la partie s'arrête, et ceux qui ont bien voté se partagent la cagnotte.
- **Faux** : l'accusé est innocenté, et le tricheur reçoit 4 mises dans sa caisse noire.
- **Tricheur jamais démasqué** : il emporte la cagnotte s'il a dépensé ses 6 mises. Sinon, la table gagne.

Il n'y a plus de dénonciation individuelle : si chacun peut accuser une fois, on élimine tout le monde un par un.

### Est-ce équilibré ?

Tricheur démasqué, à 5 joueurs, sur 4 000 parties simulées par case :

| | Vote toutes les 5 mains | Cagnotte + final | Vote final seul |
|---|---|---|---|
| Aucun indice (hasard) | 60 % | 40 % | 21 % |
| Échanges, tricheur discret | 70 % | **43 %** | 18 % |
| Échanges, tricheur gourmand | 86 % | **77 %** | 61 % |

Un vote toutes les 5 mains démasque trop souvent par simple élimination. Avec la cagnotte, la discrétion paie et la gourmandise se punit. Ces chiffres supposent une table d'accord, qui suit les doublons repérés, sinon le plus riche. Ils datent de la première version des triches.

**Avec les 9 triches tirées au sort** (500 parties par case, sur le vrai serveur, contre une table qui accuse seulement le plus riche) :

| Joueurs | Tricheur discret démasqué | Tricheur gourmand démasqué |
|---|---|---|
| 4 | 54 % | 63 % |
| 5 | 34 % | 54 % |
| 6 | 26 % | 47 % |

Les 6 mises à dépenser sont atteintes dans 98 % des parties au moins.

### Une partie racontée

> Main 6. Nadia a 16, dont une carte cachée. Le croupier montre un 10. Son écran lui propose un échange : Hugo a un as caché, elle a un 9 visible. Deux mises de caisse noire, et elle a 20.
>
> Hugo découvre un 7 caché à côté de sa dame. 17. Il râle contre sa chance, comme tout le monde.
>
> Main 9. Elle s'offre une carte dans la manche, un 5 de cœur, et fait 21. Une main plus tard, Karim reçoit le 5 de cœur. Il ne dit rien, il regarde les autres. Il est presque sûr d'en avoir déjà vu un. Mais chez qui ?

### La fin

L'application rejoue la partie avec les triches en rouge : chaque échange, chaque carte ajoutée, et qui en a été victime. Puis chacun voit son **bilan habituel**.

- Les mains où tu as été victime sont signalées : tu avais bien joué, on t'a volé.
- Les décisions prises avec un *Coup d'œil*, un *Espion* ou une carte *Dans la manche* ne sont pas notées : le tricheur en savait plus que le tableau.
- Un titre en plus : **le Limier**, pour celui qui a repéré le plus d'erreurs payantes.

### Avec les autres modes

- **Pioche** : tricheur démasqué, il reçoit un gage de chaque joueur. Jamais démasqué, il en donne un à chacun.
- **Ardoise** : il verse sa caisse noire restante sur les ardoises de son choix.

### Variantes, une fois la base testée

- **Deux tricheurs** à partir de 7 joueurs, qui ne se connaissent pas et peuvent se voler l'un l'autre.
- **Tricheur tournant** : le rôle change en secret toutes les 5 mains. L'ancien garde son tapis et devient un excellent enquêteur.
- **Peut-être personne** : une partie sur six, il n'y a aucun tricheur. La table se déchire pour rien.

---

## 4. Bien jouer doit payer

C'est ce qui empêche ces modes de devenir de simples jeux à boire.

- **Les pouvoirs se méritent.** Trois bonnes décisions de suite selon le tableau font piocher une carte.
- **L'erreur se paie autrement.** Une main gagnée malgré une erreur rapporte, mais sans carte bonus.
- **Le conseil acheté.** Avant un choix difficile, tu peux demander le bon coup. Prix : une gorgée ou une carte de ta main.
- **Le bilan de soirée.** Le tableau habituel, plus deux titres : *la Machine* (le plus de bons choix) et *le Cocu* (le plus de malchance malgré de bons choix).
- **Le lendemain**, tes erreurs t'attendent dans l'entraînement, si tu l'as accepté.

Pour ne pas aider pendant la main, le bilan détaillé ne s'affiche qu'en sortant de table, comme aujourd'hui.

---

## 5. Ce qu'il faut construire

**Ce qui existe déjà** : tables avec code, entrée en invité, blackjack et hold'em, bots, comparaison de chaque décision au tableau, bilan de sortie. Les cartes cachées ne quittent jamais le serveur, ce qui est indispensable au Tricheur.

| Étape | Contenu | Pourquoi à ce moment |
|---|---|---|
| 1 (fait) | **Le Tricheur**, avec 9 triches | Le plus original, et il s'appuie sur la comparaison au tableau. Pas de cartes à écrire. |
| 2 | Le registre et la Caméra (la liste des triches en fin de partie est faite) | Après quelques vraies parties, pour doser les indices. |
| 3 (fait) | **L'ardoise** au blackjack, avec 8 cartes du bar | Seule la monnaie change. |
| 4 | **La Pioche** au blackjack, avec 8 pouvoirs | La plus longue : il faut écrire au moins 100 cartes par niveau. |
| 5 | L'ardoise et la Pioche au hold'em, un écran commun pour la télé | Pour compléter. |

**Bots.** Ils peuvent compléter une table du Tricheur comme joueurs honnêtes, à condition que tout le monde sache que ce sont des bots.

**Si le jeu sort du cercle d'amis**, prévoir une entrée réservée aux adultes et vérifier les règles sur la promotion de l'alcool.

### Mis de côté

Le Verre à 51, le Shaker, le premier Tricheur (celui où les joueurs fournissent les cartes), le Bus, la Cote et les Enchères. Ce sont des jeux inventés ou des jeux de bar : on n'y apprend aucun coup de casino.

Aussi mis de côté, mais plus faciles à reprendre un jour :

- **La Roulette des potes** : chaque joueur possède des cases de la roulette 3D, et on mise des gages sur une personne. C'est un jeu de casino, mais sans bon coup à apprendre.
- **Le Tapis de vérité** : un hold'em où faire tapis engage un secret écrit d'avance. Il pourrait devenir une option de la Pioche.
- **Le Croupier fou** : un joueur devient croupier et invente une règle à chaque main. Écarté, car il casse le tableau.
- **Les missions secrètes** : pendant un blackjack normal, chacun a un objectif caché, comme faire tirer quelqu'un à 17.
- **La Soirée** : un hôte ouvre une soirée, les autres entrent en invité avec un QR code, et l'application enchaîne les modes puis remet des titres. Utile quand plusieurs modes existeront.

---

## Annexe : les calculs

Parties simulées avec des joueurs qui suivent le tableau, sans séparer les paires, à mise fixe. 120 000 mains par triche, 5 000 parties par ligne.

| Triche | Mains gagnées par le tricheur | Gain moyen du tricheur, en mises | Gain moyen des autres |
|---|---|---|---|
| Aucune | 43 % | −0,02 | −0,02 |
| Coup d'œil | 51 % | +0,27 | −0,02 |
| Échange | 60 % | +0,45 | −0,03 |
| Main du croupier | 56 % | +0,22 | +0,22 |
| Carte dans la manche | 80 % | +1,35 | −0,01 |
| Sabot pipé, riche en 10 et as | 44 % | +0,04 | +0,04 |
| Sabot pipé, pauvre | 41 % | −0,09 | −0,09 |

| Autre question | Résultat |
|---|---|
| Gages par tour si 6 joueurs misent 2 cartes, puis si 2 joueurs seulement | 11, puis 3,6 |
| Gorgées par heure et par personne, sans puis avec l'ardoise | 55, puis 14 à 16 |
| Gorgées réglées par main, sans puis avec les cartes du bar (bots, 6 000 mains, 2 à 6 joueurs) | 0,51, puis 0,43 à 0,52 |

**Pas simulé** : les débats avant un vote, l'effet d'une fausse preuve sur les soupçons, les pouvoirs de la Pioche et l'ardoise au hold'em. Leur dosage se réglera en jouant.
