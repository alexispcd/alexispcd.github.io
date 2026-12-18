-- Classement des titres de Meloflow par un modèle (maquette validée par Alexis le
-- 18 décembre 2026) : énergie de 0 à 100, 1 à 3 moods, 0 à 3 moments, 1 à 3
-- genres, pris dans des listes fermées (supabase/functions/_shared/meloflow/
-- criteres.json, vérifiées par l'Edge Function et l'app), confiance et « connu ».
-- Le classement du modèle est commun à tous les comptes ; une modification à la
-- main (ou une validation) est propre au compte et l'emporte toujours.
-- MusicBrainz n'est plus lu (les colonnes restent, sans écrivain).

-- ── Classement du modèle (un par titre) ──────────────────────────────────────
create table public.meloflow_classement (
  track_id   text primary key references public.meloflow_tracks(id) on delete cascade,
  energie    smallint not null check (energie between 0 and 100),
  moods      text[] not null check (cardinality(moods) between 1 and 3),
  moments    text[] not null default '{}' check (cardinality(moments) <= 3),
  genres     text[] not null check (cardinality(genres) between 1 and 3),
  confiance  numeric(3, 2) not null check (confiance between 0 and 1),
  connu      boolean not null,
  modele     text not null,
  classe_le  timestamptz not null default now()
);

alter table public.meloflow_classement enable row level security;
revoke all on public.meloflow_classement from anon, authenticated;
grant select, insert, update, delete on public.meloflow_classement to service_role;

-- ── Classement d'un compte (modifié à la main ou validé) ─────────────────────
create table public.meloflow_classement_perso (
  user_id     uuid not null references auth.users(id) on delete cascade,
  track_id    text not null references public.meloflow_tracks(id) on delete cascade,
  energie     smallint not null check (energie between 0 and 100),
  moods       text[] not null check (cardinality(moods) between 1 and 3),
  moments     text[] not null default '{}' check (cardinality(moments) <= 3),
  genres      text[] not null check (cardinality(genres) between 1 and 3),
  modifie_le  timestamptz not null default now(),
  primary key (user_id, track_id)
);

alter table public.meloflow_classement_perso enable row level security;
revoke all on public.meloflow_classement_perso from anon, authenticated;
grant select, insert, update, delete on public.meloflow_classement_perso to service_role;

-- ── Titres à classer (cron) : sans classement, les plus écoutés d'abord ──────
create function public.meloflow_titres_a_classer(p_limite integer)
returns table (
  id text, nom text, artistes text[], album text, annee integer, bpm numeric, volume numeric, genres_spotify text[]
)
language sql
stable
security definer
set search_path = public
as $$
  select t.id,
         t.nom,
         coalesce(array(select a->>'nom' from jsonb_array_elements(t.artistes) a where a->>'nom' is not null), '{}'),
         t.album_nom,
         case when t.sortie ~ '^\d{4}' then left(t.sortie, 4)::int end,
         t.bpm,
         t.volume,
         coalesce((select ar.genres_spotify from meloflow_artists ar where ar.id = t.artistes->0->>'id'), '{}')
  from meloflow_tracks t
  left join (select track_id, count(*) as n from meloflow_plays group by track_id) e on e.track_id = t.id
  left join (select track_id, 1 as l from meloflow_likes group by track_id) k on k.track_id = t.id
  where not exists (select 1 from meloflow_classement c where c.track_id = t.id)
  order by coalesce(e.n, 0) + coalesce(k.l, 0) * 2 desc, t.id
  limit p_limite;
$$;

revoke all on function public.meloflow_titres_a_classer(integer) from public, anon, authenticated;
grant execute on function public.meloflow_titres_a_classer(integer) to service_role;

-- ── Modifier ou valider le classement d'un titre (le compte connecté) ────────
-- Valeurs vérifiées par la forme (identifiants en minuscules) ; leur présence
-- dans les listes fermées est vérifiée par l'app. Le titre doit exister.
create function public.meloflow_modifier_titre(
  p_track_id text, p_energie integer, p_moods text[], p_moments text[], p_genres text[]
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Non authentifié' using errcode = '28000';
  end if;
  if p_energie is null or p_energie < 0 or p_energie > 100
     or coalesce(cardinality(p_moods), 0) not between 1 and 3
     or coalesce(cardinality(p_moments), 0) > 3
     or coalesce(cardinality(p_genres), 0) not between 1 and 3
     or exists (select 1 from unnest(p_moods || coalesce(p_moments, '{}') || p_genres) v where v !~ '^[a-z0-9-]{1,30}$') then
    raise exception 'Classement invalide' using errcode = '22023';
  end if;
  if not exists (select 1 from meloflow_tracks where id = p_track_id) then
    raise exception 'Titre inconnu' using errcode = 'P0002';
  end if;
  insert into meloflow_classement_perso (user_id, track_id, energie, moods, moments, genres, modifie_le)
  values (uid, p_track_id, p_energie, p_moods, coalesce(p_moments, '{}'), p_genres, now())
  on conflict (user_id, track_id) do update
    set energie = excluded.energie, moods = excluded.moods, moments = excluded.moments,
        genres = excluded.genres, modifie_le = excluded.modifie_le;
end;
$$;

revoke all on function public.meloflow_modifier_titre(text, integer, text[], text[], text[]) from public, anon;
grant execute on function public.meloflow_modifier_titre(text, integer, text[], text[], text[]) to authenticated;

-- ── Réserve du compte : classement en plus ───────────────────────────────────
-- Pour chaque titre : `classe` (null tant que ni le modèle ni le compte ne l'ont
-- classé) = { energie, moods, moments, genres, confiance, connu, perso } ; les
-- valeurs du compte l'emportent sur celles du modèle.
create or replace function public.meloflow_reserve()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  tz constant text := 'Europe/Paris';
  resultat jsonb;
begin
  if uid is null then
    raise exception 'Non authentifié' using errcode = '28000';
  end if;

  with ecoutes as (
    select p.track_id,
           count(*) as n,
           count(*) filter (where extract(hour from p.ecoute_le at time zone tz) >= 23
                              or extract(hour from p.ecoute_le at time zone tz) < 5) as nuit,
           count(*) filter (where p.ecoute_le >= now() - interval '6 months') as recent
    from meloflow_plays p
    where p.user_id = uid and (p.ms_ecoute is null or p.ms_ecoute >= 30000)
    group by p.track_id
  ),
  likes as (
    select track_id from meloflow_likes where user_id = uid
  ),
  ids as (
    select track_id from ecoutes union select track_id from likes
  )
  select jsonb_build_object(
    'titres', coalesce(jsonb_agg(jsonb_build_object(
      'id', t.id,
      'nom', t.nom,
      'artistes', t.artistes,
      'image', t.album_image,
      'duree_ms', t.duree_ms,
      'bpm', t.bpm,
      'volume', t.volume,
      'genres', coalesce((select ar.genres from meloflow_artists ar where ar.id = t.artistes->0->>'id'), '{}'),
      'annee', case when t.sortie ~ '^\d{4}' then left(t.sortie, 4)::int end,
      'like', l.track_id is not null,
      'n', coalesce(e.n, 0),
      'nuit', coalesce(e.nuit, 0),
      'recent', coalesce(e.recent, 0),
      'classe', case when c.track_id is null and cp.track_id is null then null else jsonb_build_object(
        'energie', coalesce(cp.energie, c.energie),
        'moods', coalesce(cp.moods, c.moods),
        'moments', coalesce(cp.moments, c.moments),
        'genres', coalesce(cp.genres, c.genres),
        'confiance', c.confiance,
        'connu', coalesce(c.connu, false),
        'perso', cp.track_id is not null
      ) end
    )), '[]'::jsonb)
  ) into resultat
  from ids
  join meloflow_tracks t on t.id = ids.track_id
  left join ecoutes e on e.track_id = t.id
  left join likes l on l.track_id = t.id
  left join meloflow_classement c on c.track_id = t.id
  left join meloflow_classement_perso cp on cp.track_id = t.id and cp.user_id = uid;

  return resultat;
end;
$$;

-- ── Avancement : titres classés en plus ──────────────────────────────────────
create or replace function public.meloflow_enrichissement()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'artistes', (select count(*) from meloflow_artists),
    'artistes_lus', (select count(*) from meloflow_artists where genres_lu_le is not null),
    'artistes_genres', (select count(*) from meloflow_artists where cardinality(genres) > 0),
    'titres', (select count(*) from meloflow_tracks),
    'titres_lus', (select count(*) from meloflow_tracks where deezer_lu_le is not null or isrc is null),
    'titres_bpm', (select count(*) from meloflow_tracks where bpm is not null),
    'titres_energie', (select count(*) from meloflow_tracks where volume is not null or bpm is not null),
    'titres_classes', (select count(*) from meloflow_classement)
  );
$$;

-- ── Playlists de mood : nouveaux moods et moments ────────────────────────────
-- Clé `mood` : un id de mood, « moment-<id> » ou « surmesure », vérifiée par
-- l'Edge Function. Les playlists des anciens moods d'énergie restent en base
-- (et sur Spotify), l'app ne les liste plus.
alter table public.meloflow_moods drop constraint if exists meloflow_moods_mood_check;
alter table public.meloflow_moods add constraint meloflow_moods_mood_check check (mood ~ '^[a-z0-9-]{1,40}$');
