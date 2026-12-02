-- Tâches : jour fixe et rappel à une heure précise.
-- - fixed : la tâche reste sur scheduled_date, le planning ne la déplace plus
--   (sauf glisser à la main). Une tâche fixée passée sans être faite est défixée la nuit.
-- - remind_at : instant de la notification propre à la tâche ; reminded_at : envoyée.
-- Le cron des rappels passe de chaque heure à toutes les 5 minutes, pour tenir
-- les heures précises (9h30) ; le rappel du jour ne part que dans les 5 premières minutes.

alter table public.task_items
  add column fixed boolean not null default false,
  add column remind_at timestamptz,
  add column reminded_at timestamptz,
  add constraint task_items_fixed_check check (not fixed or scheduled_date is not null);

create index task_items_remind_at_idx on public.task_items (remind_at)
  where status = 'todo' and remind_at is not null and reminded_at is null;

select cron.alter_job(
  (select jobid from cron.job where jobname = 'taches-rappels'),
  schedule := '*/5 * * * *'
);
