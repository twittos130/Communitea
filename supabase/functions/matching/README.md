# Matching automatique

Toutes les heures, pg_cron appelle cette fonction. Elle forme les tables des sorties
qui commencent dans moins de 48 h, puis les laisse en attente : un admin les valide
dans l'appli (écran « Tables à valider »). Les membres ne voient leur table qu'après.

## Mise en place (une seule fois)

1. Appliquer la migration `supabase/migrations/20261223000000_matching_auto.sql`.
2. Déployer la fonction depuis la racine du dépôt :
   `npx supabase login` puis
   `npx supabase functions deploy matching --no-verify-jwt --project-ref <référence du projet>`
3. Dans l'éditeur SQL, exécuter `supabase/cron/matching.sql` après y avoir mis l'URL du projet.
4. Se déclarer admin dans l'éditeur SQL :
   `insert into public.admins (user_id) select id from auth.users where email = '…';`

Aucune clé n'est à copier : la fonction utilise la clé secrète fournie par Supabase,
et pg_cron un secret aléatoire rangé dans Vault.

## Après une modification de `packages/matching`

`pnpm matching:bundle` régénère `supabase/functions/_shared/matching.js`, puis redéployer
la fonction. Un test échoue tant que la copie n'est pas à jour.

## Données sensibles

Les candidats contiennent la religion et la file. La fonction ne journalise que des
compteurs (tables, personnes placées, non placées) et tourne en région Paris (`x-region`).
