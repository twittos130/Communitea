# Akinza

Des sorties à six avec des personnes qui partagent vos racines et votre foi.

## Démarrer

Prérequis : Node.js 22 ou plus, pnpm (`npm install -g pnpm`), Git, et l'appli Expo Go sur votre téléphone.

```bash
pnpm install
pnpm dev     # puis scannez le QR code avec Expo Go
pnpm web     # ou ouvrez la version web
pnpm test
```

## Base de données (Supabase)

Le dossier `supabase/` (migrations, fonctions Edge, `config.jsonc`) est géré avec le CLI Supabase,
installé par `pnpm install` et disponible via `pnpm supabase <commande>`.

1. Créez un projet sur [supabase.com](https://supabase.com), en région Europe (Paris ou Frankfurt).
2. Reliez votre machine au projet (une seule fois) :
   `pnpm supabase login` (ouvre le navigateur), puis
   `pnpm supabase link --project-ref <référence>` (la référence est dans **Project Settings > General** ;
   le mot de passe demandé est celui de la base, choisi à la création du projet).
   Le projet lié est mémorisé dans `supabase/.temp/`, qui n'est pas envoyé sur GitHub.
3. Appliquez le schéma : `pnpm db:push` exécute, dans l'ordre, les migrations que le projet n'a pas
   encore reçues. La première fois, ajoutez le seed : `pnpm db:push --include-seed`.
   `pnpm supabase migration list --remote` montre ce qui est appliqué de chaque côté.
   Si des migrations ont déjà été passées à la main dans **SQL Editor**, dites-le au CLI avant,
   sinon il tenterait de les rejouer : `pnpm supabase migration repair --remote --status applied <versions>`
   (une version = le nombre au début du nom du fichier, par exemple `20261220000000`).
4. Branchez un SMTP personnalisé dans **Authentication > Emails > SMTP Settings** : sans lui, Supabase
   refuse de modifier les modèles d'e-mail et envoie un lien de connexion au lieu du code à 6 chiffres
   que l'appli attend. Les deux modèles (**Confirm signup**, 1re connexion d'une adresse, et **Magic Link**,
   connexions suivantes) et la longueur du code sont ensuite appliqués par l'action GitHub ci-dessous, à
   partir de `supabase/templates/code.html`. Pour ne pas attendre une fusion : onglet **Actions** >
   **Supabase** > **Run workflow**.
5. Copiez `apps/mobile/.env.example` en `apps/mobile/.env` et renseignez l'URL du projet et la clé
   « publishable » (**Project Settings > API Keys**). Ce fichier n'est jamais envoyé sur GitHub.
6. Relancez `pnpm dev` ou `pnpm web`.

### Déploiement automatique

Ensuite, plus besoin d'y penser : à chaque fusion sur `main` qui touche `supabase/`, l'action GitHub
[`.github/workflows/supabase.yml`](.github/workflows/supabase.yml) applique les migrations manquantes,
redéploie les fonctions Edge et applique les modèles d'e-mail. Pour l'activer, ajoutez deux secrets dans **Settings > Secrets and variables >
Actions** du dépôt GitHub :

- `SUPABASE_ACCESS_TOKEN` : un jeton créé sur <https://supabase.com/dashboard/account/tokens> ;
- `SUPABASE_DB_PASSWORD` : le mot de passe de la base (**Project Settings > Database**).

Le résultat de chaque exécution se lit dans l'onglet **Actions** du dépôt, où l'on peut aussi la relancer
à la main (« Run workflow »). Les fonctions Edge peuvent toujours se déployer depuis votre machine avec
`pnpm supabase functions deploy matching` ; voir le README de chaque fonction pour le reste de sa mise en place
(cron, secrets).

Ne lancez pas `pnpm supabase config push` sans avoir lu `pnpm supabase config diff` : `config.jsonc`
décrit la base **locale** (connexions anonymes activées, URL du site en 127.0.0.1…) et écraserait les
réglages du projet en ligne.

### Base locale (facultatif, nécessite Docker)

`pnpm supabase start` lance une copie complète de Supabase sur votre machine (Postgres, Auth, fonctions)
et affiche son URL et ses clés, à mettre dans `apps/mobile/.env`. Les e-mails n'en sortent pas : ils se
lisent sur <http://127.0.0.1:54324>, avec le code de connexion, sans SMTP. Les migrations, le seed et
les modèles d'e-mail de `supabase/templates/` sont appliqués automatiquement. `pnpm supabase stop` l'arrête.

Voir `CLAUDE.md` pour l'organisation du code et les règles du projet.
