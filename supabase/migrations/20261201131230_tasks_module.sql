-- Module Tâches : PWA séparée (/taches/) qui répartit les tâches perso sur les jours.
-- Toute écriture passe par l'Edge Function `taches` (service_role) : chaque
-- changement replanifie les jours suivants et met à jour Google Agenda, le front
-- ne fait donc que lire. Les jetons Google vont dans source_connections
-- (provider 'google'), déjà réservée à la service_role.

-- ── task_recurrences ─────────────────────────────────────────────────────────
-- Modèle d'une tâche qui revient. next_on : prochaine échéance, une tâche est
-- créée ce jour-là (deadline = next_on) puis next_on avance d'un intervalle.
create table public.task_recurrences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  points smallint not null check (points between 1 and 3),
  interval_unit text not null check (interval_unit in ('day', 'week', 'month')),
  interval_count smallint not null default 1 check (interval_count between 1 and 365),
  next_on date not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index task_recurrences_user_id_idx on public.task_recurrences (user_id);

-- ── task_items ───────────────────────────────────────────────────────────────
-- points null : estimation par l'IA en cours. scheduled_date null : pas encore
-- placée. done_on : jour local (Europe/Paris) où la tâche a été faite. Une tâche
-- faite reste comptée dans la capacité de son scheduled_date, même faite en avance.
create table public.task_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  notes text null check (char_length(notes) <= 2000),
  points smallint null check (points between 1 and 3),
  points_source text not null default 'ia' check (points_source in ('ia', 'manuel')),
  deadline date null,
  scheduled_date date null,
  status text not null default 'todo' check (status in ('todo', 'done')),
  done_on date null,
  postpone_count smallint not null default 0 check (postpone_count >= 0),
  recurrence_id uuid null references public.task_recurrences(id) on delete set null,
  steps jsonb null check (steps is null or jsonb_typeof(steps) = 'array'),
  explanation text null,
  gcal_event_id text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint task_items_done_check check ((status = 'done') = (done_on is not null))
);
create index task_items_user_status_idx on public.task_items (user_id, status, scheduled_date);
create index task_items_recurrence_id_idx on public.task_items (recurrence_id);

-- ── task_settings ────────────────────────────────────────────────────────────
-- Une ligne par compte, créée par l'Edge Function au premier passage.
-- shortcut_token_hash : SHA-256 du jeton du Raccourci Siri, jamais lisible par le front.
create table public.task_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  weekday_capacity smallint not null default 3 check (weekday_capacity between 1 and 10),
  weekend_capacity smallint not null default 5 check (weekend_capacity between 1 and 10),
  notify_weekday_at time not null default '18:00',
  notify_weekend_at time not null default '09:00',
  gcal_calendar_id text null,
  shortcut_token_hash text null unique,
  updated_at timestamptz not null default now()
);

-- ── task_push_subscriptions ──────────────────────────────────────────────────
-- Abonnements web push (un par appareil), service_role seule.
create table public.task_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index task_push_subscriptions_user_id_idx on public.task_push_subscriptions (user_id);

-- ── RLS et droits ────────────────────────────────────────────────────────────
alter table public.task_recurrences enable row level security;
alter table public.task_items enable row level security;
alter table public.task_settings enable row level security;
alter table public.task_push_subscriptions enable row level security;

create policy "user lit ses récurrences" on public.task_recurrences
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "user lit ses tâches" on public.task_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "user lit ses réglages tâches" on public.task_settings
  for select to authenticated using ((select auth.uid()) = user_id);
-- task_push_subscriptions : aucune policy, service_role seule.

revoke all on public.task_recurrences, public.task_items, public.task_settings,
  public.task_push_subscriptions from anon, authenticated;

grant select on public.task_recurrences, public.task_items to authenticated;
-- Lecture des réglages sans le hash du jeton.
grant select (user_id, weekday_capacity, weekend_capacity, notify_weekday_at,
  notify_weekend_at, gcal_calendar_id, updated_at) on public.task_settings to authenticated;

grant select, insert, update, delete on public.task_recurrences, public.task_items,
  public.task_settings, public.task_push_subscriptions to service_role;
