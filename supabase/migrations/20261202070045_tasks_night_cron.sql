-- Recalcul de la nuit des Tâches : chaque nuit à 1h UTC (2h ou 3h à Paris), la
-- fonction `taches` reporte les tâches en retard, crée celles des récurrences
-- arrivées à échéance et construit la journée.
-- La clé service_role n'est jamais écrite ici : la commande la lit dans le coffre
-- (secret `taches_service_role`, rangé à la main hors repo).

select cron.schedule(
  'taches-nuit',
  '0 1 * * *',
  $$
  select net.http_post(
    url := 'https://fdijofhfrtsipsjxinbo.supabase.co/functions/v1/taches',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        select decrypted_secret from vault.decrypted_secrets where name = 'taches_service_role'
      )
    ),
    body := '{"action":"nuit"}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);
