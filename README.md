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

1. Créez un projet sur [supabase.com](https://supabase.com), en région Europe (Paris ou Frankfurt).
2. Dans **SQL Editor**, exécutez dans l'ordre les fichiers de `supabase/migrations/`, puis `supabase/seed.sql`.
3. Dans **Authentication > Emails > Templates**, remplacez **les deux** modèles **Confirm signup**
   (1re connexion d'une adresse) et **Magic Link** (connexions suivantes) par un texte qui contient le code,
   par exemple : `Votre code Akinza : {{ .Token }}` (sinon Supabase envoie un lien au lieu d'un code).
   Vérifiez que **Authentication > Providers > Email > Email OTP Length** vaut 6.
4. Copiez `apps/mobile/.env.example` en `apps/mobile/.env` et renseignez l'URL du projet et la clé
   « publishable » (**Project Settings > API Keys**). Ce fichier n'est jamais envoyé sur GitHub.
5. Relancez `pnpm dev` ou `pnpm web`.

Voir `CLAUDE.md` pour l'organisation du code et les règles du projet.
