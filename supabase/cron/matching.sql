-- Planifie le matching automatique toutes les heures.
-- À exécuter UNE fois dans l'éditeur SQL de Supabase, après :
--   1. la migration 20261223000000_matching_auto.sql ;
--   2. le déploiement de la fonction : npx supabase functions deploy matching --no-verify-jwt
--
-- Seule ligne à adapter : l'URL du projet (Project Settings > API > Project URL).
-- Ce n'est pas un secret. Ne collez ici aucune clé.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Adresse du projet, utilisée par pg_cron pour appeler la fonction.
select vault.create_secret('https://VOTRE-PROJET.supabase.co', 'project_url');

-- Secret aléatoire partagé entre pg_cron et la fonction : personne n'a besoin de le connaître.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'matching_cron_secret');

-- Toutes les heures, à la minute 5. La fonction tourne à Paris (x-region: eu-west-3).
select cron.schedule(
  'akinza-matching',
  '5 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/matching',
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

-- Pour vérifier : select * from cron.job_run_details order by start_time desc limit 5;
-- Pour arrêter  : select cron.unschedule('akinza-matching');
