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

1. Créez un projet Supabase en région UE.
2. Installez la CLI : `npm install -g supabase`, puis `supabase init` (garde le dossier `supabase/migrations`).
3. `supabase link --project-ref <votre-ref>` puis `supabase db push` pour appliquer le schéma.
4. Chargez les référentiels : collez `supabase/seed.sql` dans l'éditeur SQL de Supabase.

Les clés Supabase vont dans `apps/mobile/.env` (jamais dans Git).

Voir `CLAUDE.md` pour l'organisation du code et les règles du projet.
