# Casin

Apprendre et jouer aux jeux de casino, seul ou à plusieurs. Aucun argent réel.

- **Jouer** : blackjack et hold’em, contre des bots, entre amis, ou les deux ; et Le Tricheur, un blackjack où l’un des joueurs triche en secret.
- **S’entraîner** : leçons, exercices, révisions et table libre avec coach ; quiz en direct et blackjack coaché à plusieurs.

Deux façons d’entrer : avec Google, la progression est sauvegardée ; en invité, tout est jouable mais rien n’est conservé (la progression reste dans la mémoire de l’onglet, sans passer par la base).

## Lancer avec Docker

```
cp .env.example .env      # facultatif : identifiants Google
docker compose up -d --build
```

Le site est sur http://localhost:3000 (port : `WEB_PORT`). Si l’ancienne version tourne encore, ferme-la d’abord : elle occupe ce port.

| Service | Rôle |
|---|---|
| `web` | nginx : pages, et aiguillage de `/api` et `/ws`. Seul service exposé. |
| `api` | Comptes, connexion Google, progression. Seul à toucher la base, dans le volume `data`. |
| `game` | Tables multijoueur en WebSocket. Tout est en mémoire : un redémarrage ferme les tables. |

Reprendre dans Docker les comptes créés sans Docker (remplace la base du volume) :

```
npm run export
docker compose stop api
docker compose run --rm -v ./data/export.db:/import.db:ro api sh -c "rm -f /data/casin.db* && cp /import.db /data/casin.db"
docker compose up -d
```

## Lancer sans Docker

Double-clic sur `Lancer.bat`, ou `npm install` puis `npm start`. Tout tourne alors dans un seul processus. Tests : `npm test`. Node 20.12 ou plus.

Variables utiles : `PORT`, `HOST` (127.0.0.1 par défaut ; 0.0.0.0 pour jouer depuis d’autres appareils), `CASIN_DB`, et celles de `.env.example`.

## Mettre en ligne

Gratuitement, avec Render et Turso : voir [DEPLOIEMENT.md](DEPLOIEMENT.md).

## Connexion Google

1. Sur https://console.cloud.google.com/apis/credentials, créer un « ID client OAuth » de type « Application Web ».
2. URI de redirection autorisée : `http://localhost:3000/api/auth/google/callback` (ou `PUBLIC_URL` suivi du même chemin).
3. Reporter l’identifiant et le secret dans `.env`, puis relancer.

Pour essayer en local avant cette étape : `DEV_LOGIN=1` dans `.env` affiche un bouton « compte de test ». Il disparaît dès que Google est configuré ou que `PUBLIC_URL` est en https.

Anciens comptes (invités, pseudo et mot de passe) : ils ne s’ouvrent plus, mais leur progression est conservée. La première connexion Google faite depuis un navigateur où l’un d’eux était encore ouvert le reprend, à condition que ce compte Google soit nouveau sur le site.

Sans ces deux valeurs, on ne joue qu’en invité. Le bouton Google est aussi masqué quand le site est ouvert à une autre adresse que `PUBLIC_URL`, car Google refuserait le retour. Hors localhost, Google exige un nom de domaine en https. Seuls l’identifiant Google et le prénom sont lus ; l’e-mail n’est pas demandé.

## Tables multijoueur

- Un code de 5 caractères ou le lien copié suffisent pour rejoindre, avec Google ou en invité.
- Le créateur est administrateur : règles, jetons de chacun, exclusion, pause, fermeture aux nouveaux. Il peut passer la main. S’il est déconnecté plus de 2 minutes, un autre joueur le remplace.
- Règles et montants modifiés en cours de main s’appliquent à la fin de celle-ci.
- Le serveur mélange, arbitre et n’envoie jamais à un joueur les cartes cachées ou la bonne réponse avant l’heure.
- Une table vide depuis 15 minutes est supprimée.

## Bots

Trois forces : Débutant, Habitué, Requin. Ils se choisissent à la création, dans le salon d’attente, ou en cours de partie (bouton « Ajouter des bots »). Ils cèdent leur place quand un ami rejoint une table pleine, et sont remplacés quand ils n’ont plus de jetons. Ils ne voient jamais les cartes cachées. Réglages dans `server/game/bots.js` ; `npm test` vérifie que chaque niveau bat le précédent.

## Le Tricheur

Un mode du blackjack (Jouer, Blackjack, Le Tricheur). 4 à 6 joueurs, dont 3 humains au moins, sur 15 mains. Un humain tiré au sort triche ; les autres le démasquent par un vote, ouvert quand la cagnotte est pleine, puis après la dernière main. Règles et équilibrage : `IDEES.md`, partie 3.

- Prix, durée et conditions de victoire : `public/js/engine/tricheur.js`. Déroulé : `server/game/tricheur.js`. Écrans : `public/js/views/tricheur.js`, dessins : `public/js/views/tricheur-art.js`.
- Le rôle, la caisse noire et les cartes cachées ne partent que vers le joueur concerné, jusqu’à la fin ; `npm test` le vérifie sur des parties entières.
- Pour essayer seul : ouvre la table, puis rejoins-la depuis d’autres onglets avec le code.

## L’ardoise

Un mode du blackjack (Jouer, Blackjack, L’ardoise), de 1 à 7 joueurs, bots compris. On mise 2 ou 4 gorgées. Perdu : la mise va sur ton ardoise. Gagné : tu l’effaces, ou tu l’envoies à quelqu’un. L’addition tombe toutes les 5 mains, 3 gorgées au plus, et le reste est effacé. Règles complètes : `IDEES.md`, partie 2.

- Une main gagnée sans erreur, selon le tableau, donne une carte du bar. Elle se joue tout de suite ou se perd. Un blackjack servi n’en donne pas : aucune décision n’a été prise.
- Cartes : `public/js/engine/ardoise.js`. Déroulé : `server/game/ardoise.js`. Écrans : `public/js/views/ardoise.js`, dessins : `public/js/views/ardoise-art.js`.
- Abandonner coûte la moitié de la mise : quand c’est autorisé, on mise deux par deux (2 ou 4). Sinon, de 1 à 5.
- Un blackjack efface l’ardoise et oblige à distribuer la moitié de la mise, arrondie au-dessus si elle est impaire.
- Réglables : mise maximum, mains entre deux additions, gorgées par addition (4 au plus), cartes du bar, abandon.

## Bilan de table

Toute sortie de table (se lever, être retiré, table fermée, changer de page) affiche un bilan : mains, jetons, et chaque décision comparée au tableau de l’entraînement. Le joueur peut alors s’entraîner sur ses erreurs ou les ajouter à ses révisions. Au hold’em, seules les entrées de premier joueur et les tirages sont notés ; le reste n’a pas de réponse sûre. Code : `public/js/journal.js`, `server/game/judge.js`, `public/js/views/bilan.js`.

Idées pour la suite : [IDEES.md](IDEES.md).

## Organisation

| Dossier | Rôle |
|---|---|
| `public/js/engine/` | Règles et calculs, sans interface, partagés avec le serveur |
| `public/js/games/` | Questions, leçons et explications de chaque jeu |
| `public/js/views/` | Pages ; `home.js` l’entrée, `tables.js` crée et rejoint, `room.js` affiche une table |
| `public/js/home3d.js`, `fx.js`, `sfx.js`, `dealing.js` | Décor 3D, particules, sons, animation des cartes |
| `public/js/guest.js` | Mode invité : remplace l’API par la mémoire de l’onglet |
| `public/vendor/three.js` | three.js 0.188 réduit aux classes utilisées (esbuild) ; pour en ajouter une, refaire le paquet |
| `server/` | API Express, comptes, Google, progression |
| `server/game/` | Tables : `hub.js` (codes, connexions), `room.js` (déroulé, droits), moteurs |
| `docker/`, `compose.yaml` | Conteneurs |

## Répétition espacée

Une réponse juste fait monter la case d'un niveau, mais seulement si elle était à revoir : délais de 10 min, 1, 3, 8 puis 21 jours. Une erreur la ramène au début, ou au niveau 2 si elle était maîtrisée. Une réponse juste mais lente (plus de 15 s) ne fait pas monter. Voir `server/progress.js`.

## Ajouter un jeu

Créer `public/js/games/xxx.js` avec `id`, `name`, `items()`, `ask(item)`, `lessons()`, `modes`, `itemName()`, puis l'ajouter à la liste de `games/index.js`. La progression, les révisions et les pages suivent.

## Limites

- En solo, le navigateur corrige les réponses et les envoie au serveur : suffisant pour s'entraîner, à revoir avant tout classement entre joueurs.
- Les espérances du blackjack supposent un sabot infini, très proche de 6 à 8 jeux.
- Les mains de départ au hold'em sont une version simplifiée, pas une solution exacte.
