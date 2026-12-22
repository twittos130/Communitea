-- Envoie les notifications toutes les 5 minutes.
-- À exécuter UNE fois dans l'éditeur SQL de Supabase, après :
--   1. supabase/cron/matching.sql (qui crée les secrets project_url et matching_cron_secret) ;
--   2. le déploiement : npx supabase functions deploy notifications --no-verify-jwt --use-api --project-ref <référence>

select cron.schedule(
  'akinza-notifications',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/notifications',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-region', 'eu-west-3',
      'x-akinza-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'matching_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);

-- Pour arrêter : select cron.unschedule('akinza-notifications');
