-- Ordre des tâches dans un jour : par ordre d'arrivée, puis placement à la main.
-- `position` : plus petite en haut. Une tâche qui arrive sur un jour (ajoutée, glissée,
-- replacée par le planning) prend l'instant de son arrivée, donc la dernière place ;
-- un placement à la main entre deux tâches prend le milieu de leurs positions.
-- Les tâches existantes gardent l'ordre affiché jusqu'ici (à faire par priorité puis
-- ancienneté, faites en bas), en petits nombres, sous toute arrivée future.

alter table public.task_items
  add column position double precision not null default extract(epoch from clock_timestamp());

with ordre as (
  select id, row_number() over (
    partition by user_id, scheduled_date
    order by (status = 'done'),
      case priority when 'haute' then 0 when 'basse' then 2 else 1 end,
      created_at, id
  ) as rang
  from public.task_items
)
update public.task_items t
set position = ordre.rang
from ordre
where ordre.id = t.id;

create index task_items_user_day_position_idx
  on public.task_items (user_id, scheduled_date, position);
