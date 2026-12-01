-- Priorité d'une tâche (Haute, Normale, Basse), choisie à l'ajout ou en modifiant.
-- La planification place d'abord les deadlines à 7 jours, puis par priorité,
-- puis par nombre de reports, puis par ancienneté. Les tâches existantes passent en normale.

alter table public.task_items
  add column priority text not null default 'normale'
    constraint task_items_priority_check check (priority in ('haute', 'normale', 'basse'));
