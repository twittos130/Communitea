# Notifications

La base prépare les notifications dans `notification_outbox` :

- table validée par l'admin ;
- pas de table possible ;
- prénoms dévoilés la veille ;
- rappel 3 h avant ;
- nouveau message dans le groupe (au plus une notification par quart d'heure) ;
- demande d'avis 2 h après la sortie ;
- envie réciproque.

Toutes les 5 minutes, cette fonction les envoie par le service Expo.

Les textes restent neutres sur l'écran verrouillé : ils ne mentionnent ni l'activité, ni la religion, ni le contenu des messages.

## Mise en place

1. Activer le matching d'abord (`supabase/functions/matching/README.md`), qui crée les secrets Vault.
2. Lier l'appli à un projet Expo (une seule fois, dans `apps/mobile`) : `npx eas-cli@latest init`.
   Cela ajoute `extra.eas.projectId` dans `app.json`. Sans projet EAS, l'appli fonctionne,
   simplement sans notifications.
3. Déployer :
   `npx supabase functions deploy notifications --no-verify-jwt --use-api --project-ref <référence>`
4. Dans l'éditeur SQL, exécuter `supabase/cron/notifications.sql`.

Expo Go ne reçoit pas les notifications à distance sur Android : pour les tester sur Android,
il faut une version de développement (`npx eas-cli@latest build --profile development`).
Sur iPhone, Expo Go suffit pour un premier essai.

Facultatif : le secret `EXPO_ACCESS_TOKEN` (Edge Functions > Secrets) si la sécurité renforcée
des envois est activée dans le compte Expo.
