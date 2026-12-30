# Mettre Casin en ligne gratuitement (Render + Turso)

- **Render** fait tourner le site, l’API et les tables multijoueur.
- **Turso** conserve les comptes et la progression, car le disque gratuit de Render est effacé à chaque redémarrage.

Tout se passe sur la branche `turso`. `main` n’est pas touchée.

Les noms des boutons peuvent changer un peu d’un mois à l’autre sur ces sites.

## 1. Créer la base Turso

1. Crée un compte sur https://app.turso.tech (offre gratuite).
2. Crée une base nommée `casin`, en Europe si le choix est proposé. Si on te demande un moteur, prends **libSQL**.
3. Copie son **URL** : `libsql://casin-….turso.io`.
4. Crée un **jeton** (token) pour cette base, en lecture et écriture, sans expiration. Copie-le tout de suite.

Laisse la base vide : le site crée ses tables au premier démarrage. Le jeton est un mot de passe : jamais dans le dépôt, qui est public.

## 2. Créer le site sur Render

1. Crée un compte sur https://dashboard.render.com avec GitHub, et autorise l’accès au dépôt `casin`.
2. **New → Blueprint**, puis choisis `VillalbaEnzo/casin`.
3. Branche : **`turso`** (pas `main`). Render y lit `render.yaml`, qui contient déjà tous les réglages.
4. Remplis les deux valeurs demandées :

   | Variable | Valeur |
   |---|---|
   | `TURSO_DATABASE_URL` | l’URL `libsql://…` |
   | `TURSO_AUTH_TOKEN` | le jeton |

5. Vérifie que l’offre affichée est **Free**, puis valide.
6. Ouvre le service et attends, dans **Logs**, la ligne `Turso : comptes rechargés, sauvegarde active.`

L’adresse du site est en haut de la page, du type `https://casin-xxxx.onrender.com`. On peut déjà y jouer en invité, seul ou à plusieurs.

## 3. Activer la connexion Google

Sans elle, rien n’est sauvegardé : les invités n’ont pas de compte.

1. Sur https://console.cloud.google.com, crée un projet `casin`.
2. Configure l’**écran de consentement OAuth** : type **Externe**, un nom, ton e-mail.
3. **Audience** : publie l’application. Si elle reste en mode test, seuls les comptes ajoutés comme utilisateurs de test pourront se connecter.
4. **Identifiants (Clients) → Créer → ID client OAuth → Application Web**.
5. Dans **URI de redirection autorisés**, ajoute l’adresse exacte de ton site suivie de :

   ```
   /api/auth/google/callback
   ```

   Exemple : `https://casin-xxxx.onrender.com/api/auth/google/callback`
6. Sur Render, dans **Environment**, ajoute `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET`, puis enregistre et redéploie.

## 4. Vérifier que tout est conservé

1. Connecte-toi avec Google et réponds à quelques questions.
2. Attends quelques secondes, puis sur Render : **Manual Deploy → Deploy latest commit**.
3. Une fois le site revenu, recharge la page : ta progression doit être là.

## Mettre à jour

```
git switch turso
git push
```

Chaque push sur `turso` redéploie le site. Pour y amener des changements faits sur `main` : `git switch turso`, `git merge main`, `git push`.

Déploie quand personne ne joue : les tables ouvertes se ferment, et ce qui est joué pendant la bascule peut ne pas être sauvegardé.

## À savoir

- **Veille** : après 15 minutes sans activité, le site s’endort. La visite suivante prend environ une minute.
- **Tables multijoueur** : elles restent en mémoire et ne survivent pas à un redémarrage.
- **Sauvegarde** : elle part environ une seconde après chaque action. Un plantage brutal peut perdre cette dernière seconde.
- **Un seul serveur par base** : n’utilise pas l’URL Turso du site sur ton PC, il prendrait la main et le site cesserait d’enregistrer. En local, laisse `TURSO_DATABASE_URL` vide.
- **Anciens comptes** : ceux de `data/casin.db` sur ton PC ne sont pas envoyés en ligne.
- **Turso inactif** : une base gratuite longtemps inutilisée peut être mise en pause ; réactive-la depuis Turso.

## En cas de problème

| Symptôme | Cause probable |
|---|---|
| `Turso injoignable, démarrage annulé` | URL fausse, jeton incomplet (`401`), ou base en pause. Le site refuse de démarrer pour ne pas écraser les comptes. |
| `redirect_uri_mismatch` chez Google | L’URI de l’étape 3 ne correspond pas exactement à l’adresse du site. |
| Pas de bouton Google | Une des deux variables Google manque. |
| `un autre serveur a pris le relais` | Normal pendant un déploiement. Sinon, un autre serveur utilise la même base. |
