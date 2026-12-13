-- Lot T4 : suivi d'une régénération du plan (Modifier le plan).
-- Première semaine régénérée, posée par regenerate-plan au départ et remise à null
-- à la fin. Elle distingue une régénération d'une génération (une régénération
-- échouée se reprend, elle n'efface jamais le plan), donne l'avancement affiché et
-- le point de reprise de « Réessayer ». Null pour tous les plans existants.
alter table public.training_plans
  add column regen_from_week smallint
  constraint training_plans_regen_from_week_check check (regen_from_week > 0);

comment on column public.training_plans.regen_from_week is
  'Première semaine en cours de régénération (lot T4), null hors régénération.';
