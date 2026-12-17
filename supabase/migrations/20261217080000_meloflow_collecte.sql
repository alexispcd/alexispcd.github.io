-- Lot M1 de Meloflow : collecte des écoutes et des likes Spotify.
-- Écritures par l'Edge Function meloflow seulement (service_role) ; chaque compte lit
-- ses propres lignes (RLS), le catalogue des titres est lisible par tout compte connecté.

-- ── Catalogue des titres ─────────────────────────────────────────────────────
-- Une ligne par titre Spotify (id de spotify:track:<id>), partagée par les comptes.
-- Un titre importé de l'export n'a d'abord que ses noms ; la synchro le complète
-- (enrichi_le posé) avec GET /tracks.
create table public.meloflow_tracks (
  id           text primary key,
  nom          text not null,
  artistes     jsonb not null default '[]'::jsonb, -- [{ id?, nom }] dans l'ordre de Spotify
  album_id     text null,
  album_nom    text null,
  album_image  text null,
  sortie       text null, -- release_date de l'album : AAAA, AAAA-MM ou AAAA-MM-JJ
  duree_ms     integer null,
  isrc         text null,
  enrichi_le   timestamptz null,
  cree_le      timestamptz not null default now()
);

create index meloflow_tracks_a_enrichir_idx on public.meloflow_tracks (cree_le) where enrichi_le is null;

alter table public.meloflow_tracks enable row level security;
revoke all on public.meloflow_tracks from anon, authenticated;
grant select on public.meloflow_tracks to authenticated;
grant select, insert, update, delete on public.meloflow_tracks to service_role;
create policy meloflow_tracks_lecture on public.meloflow_tracks for select to authenticated using (true);

-- ── Écoutes ──────────────────────────────────────────────────────────────────
-- Une ligne par écoute, datée de sa fin (played_at de l'API, ts de l'export).
-- source 'api' : recently-played (sans durée ni skip) ; 'export' : Extended
-- streaming history (durée écoutée, skip). Une écoute de l'export remplace celle
-- de l'API du même titre à 2 minutes près (fonction meloflow_importer).
create table public.meloflow_plays (
  user_id    uuid not null references auth.users(id) on delete cascade,
  ecoute_le  timestamptz not null,
  track_id   text not null references public.meloflow_tracks(id),
  ms_ecoute  integer null,
  passe      boolean null,
  source     text not null check (source in ('api', 'export')),
  primary key (user_id, ecoute_le, track_id)
);

create index meloflow_plays_titre_idx on public.meloflow_plays (user_id, track_id, ecoute_le);

alter table public.meloflow_plays enable row level security;
revoke all on public.meloflow_plays from anon, authenticated;
grant select on public.meloflow_plays to authenticated;
grant select, insert, update, delete on public.meloflow_plays to service_role;
create policy meloflow_plays_lecture on public.meloflow_plays for select to authenticated using (user_id = (select auth.uid()));

-- ── Likes ────────────────────────────────────────────────────────────────────
create table public.meloflow_likes (
  user_id   uuid not null references auth.users(id) on delete cascade,
  track_id  text not null references public.meloflow_tracks(id),
  ajoute_le timestamptz not null,
  primary key (user_id, track_id)
);

alter table public.meloflow_likes enable row level security;
revoke all on public.meloflow_likes from anon, authenticated;
grant select on public.meloflow_likes to authenticated;
grant select, insert, update, delete on public.meloflow_likes to service_role;
create policy meloflow_likes_lecture on public.meloflow_likes for select to authenticated using (user_id = (select auth.uid()));

-- ── État de la collecte, par compte ──────────────────────────────────────────
create table public.meloflow_sync (
  user_id          uuid primary key references auth.users(id) on delete cascade,
  derniere_ecoute  timestamptz null, -- curseur after de recently-played
  synchro_le       timestamptz null, -- dernière synchro réussie
  likes_complets_le timestamptz null, -- dernière relecture complète des likes
  erreur           text null,        -- dernière erreur, lisible par l'utilisateur
  erreur_le        timestamptz null
);

alter table public.meloflow_sync enable row level security;
revoke all on public.meloflow_sync from anon, authenticated;
grant select on public.meloflow_sync to authenticated;
grant select, insert, update, delete on public.meloflow_sync to service_role;
create policy meloflow_sync_lecture on public.meloflow_sync for select to authenticated using (user_id = (select auth.uid()));

-- ── Import de l'export, par paquet ───────────────────────────────────────────
-- p_ecoutes : [{ track_id, ecoute_le, ms_ecoute, passe, nom, artiste, album }].
-- Crée les titres inconnus avec leurs seuls noms, retire les écoutes 'api' du même
-- titre à 2 minutes près (l'export est plus riche), puis ajoute les écoutes.
-- Renvoie le nombre d'écoutes ajoutées (les doublons exacts sont ignorés).
create function public.meloflow_importer(p_user_id uuid, p_ecoutes jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  ajoutees integer;
begin
  create temporary table lot on commit drop as
  select
    e->>'track_id' as track_id,
    (e->>'ecoute_le')::timestamptz as ecoute_le,
    nullif(e->>'ms_ecoute', '')::integer as ms_ecoute,
    (e->>'passe')::boolean as passe,
    coalesce(nullif(e->>'nom', ''), 'Titre inconnu') as nom,
    nullif(e->>'artiste', '') as artiste,
    nullif(e->>'album', '') as album
  from jsonb_array_elements(p_ecoutes) as e;

  insert into meloflow_tracks (id, nom, artistes, album_nom)
  select distinct on (track_id)
    track_id, nom,
    case when artiste is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('nom', artiste)) end,
    album
  from lot
  order by track_id
  on conflict (id) do nothing;

  delete from meloflow_plays p
  using lot l
  where p.user_id = p_user_id
    and p.source = 'api'
    and p.track_id = l.track_id
    and p.ecoute_le between l.ecoute_le - interval '2 minutes' and l.ecoute_le + interval '2 minutes';

  insert into meloflow_plays (user_id, ecoute_le, track_id, ms_ecoute, passe, source)
  select p_user_id, ecoute_le, track_id, ms_ecoute, passe, 'export' from lot
  on conflict do nothing;
  get diagnostics ajoutees = row_count;
  return ajoutees;
end;
$$;

revoke all on function public.meloflow_importer(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.meloflow_importer(uuid, jsonb) to service_role;

-- ── Écoutes récentes de l'API ────────────────────────────────────────────────
-- p_ecoutes : [{ track_id, ecoute_le }] (titres déjà dans meloflow_tracks). Une
-- écoute déjà connue par l'export (même titre à 2 minutes près) n'est pas ajoutée.
-- Renvoie le nombre d'écoutes ajoutées.
create function public.meloflow_ajouter_recentes(p_user_id uuid, p_ecoutes jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  ajoutees integer;
begin
  insert into meloflow_plays (user_id, ecoute_le, track_id, source)
  select p_user_id, (e->>'ecoute_le')::timestamptz, e->>'track_id', 'api'
  from jsonb_array_elements(p_ecoutes) as e
  where not exists (
    select 1 from meloflow_plays p
    where p.user_id = p_user_id
      and p.track_id = e->>'track_id'
      and p.source = 'export'
      and p.ecoute_le between (e->>'ecoute_le')::timestamptz - interval '2 minutes'
                          and (e->>'ecoute_le')::timestamptz + interval '2 minutes'
  )
  on conflict do nothing;
  get diagnostics ajoutees = row_count;
  return ajoutees;
end;
$$;

revoke all on function public.meloflow_ajouter_recentes(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.meloflow_ajouter_recentes(uuid, jsonb) to service_role;

-- ── Collecte toutes les 30 minutes ───────────────────────────────────────────
-- recently-played ne garde que les 50 dernières écoutes (2 h 30 à 3 h de musique) :
-- un passage toutes les 30 minutes n'en perd aucune. Même clé que les crons de Tâches,
-- lue dans le coffre (`taches_service_role`).
select cron.schedule(
  'meloflow-collecte',
  '7,37 * * * *',
  $$
  select net.http_post(
    url := 'https://fdijofhfrtsipsjxinbo.supabase.co/functions/v1/meloflow',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        select decrypted_secret from vault.decrypted_secrets where name = 'taches_service_role'
      )
    ),
    body := '{"action":"collecte"}'::jsonb,
    timeout_milliseconds := 120000
  );
  $$
);
