-- Rappels des Tâches : chaque heure pile, la fonction `taches` regarde pour chaque
-- compte si c'est l'heure de son rappel à Paris (18h en semaine, 9h le week-end par
-- défaut) et envoie les tâches encore à faire aujourd'hui, s'il en reste.
-- Même clé que le recalcul de la nuit, lue dans le coffre (`taches_service_role`).

select cron.schedule(
  'taches-rappels',
  '0 * * * *',
  $$
  select net.http_post(
    url := 'https://fdijofhfrtsipsjxinbo.supabase.co/functions/v1/taches',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        select decrypted_secret from vault.decrypted_secrets where name = 'taches_service_role'
      )
    ),
    body := '{"action":"notifier"}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);
