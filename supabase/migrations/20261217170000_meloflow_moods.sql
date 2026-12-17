-- Playlists par mood de Meloflow (maquette validée le 17 décembre 2026) : volume
-- des titres (gain de Deezer, lu avec le BPM), réserve de titres d'un compte pour
-- le calcul de l'énergie sur l'appareil, playlists de mood créées sur Spotify.

-- ── Titres : volume de Deezer ─────────────────────────────────────────────────
alter table public.meloflow_tracks
  add column volume numeric(4, 1) null check (volume is null or (volume >= -40 and volume <= 10));

-- Tous les titres relus sur Deezer (BPM et volume) : le volume n'était pas gardé.
update public.meloflow_tracks set deezer_lu_le = null where deezer_lu_le is not null;

-- ── Playlists de mood (une par mood et par compte) ───────────────────────────
create table public.meloflow_moods (
  user_id     uuid not null references auth.users(id) on delete cascade,
  mood        text not null check (mood in ('calme', 'pose', 'energique', 'afond', 'nuit', 'love', 'oldschool', 'surmesure')),
  spotify_id  text not null,
  nom         text not null,
  titres      jsonb not null default '[]'::jsonb, -- ids Spotify, dans l'ordre de la playlist
  pochettes   jsonb not null default '[]'::jsonb, -- 4 pochettes d'album au plus, pour la mosaïque
  reglages    jsonb not null default '{}'::jsonb,
  cree_le     timestamptz not null default now(),
  maj_le      timestamptz not null default now(),
  primary key (user_id, mood)
);

alter table public.meloflow_moods enable row level security;
revoke all on public.meloflow_moods from anon, authenticated;
grant select on public.meloflow_moods to authenticated;
grant select, insert, update, delete on public.meloflow_moods to service_role;
create policy meloflow_moods_lecture on public.meloflow_moods for select to authenticated using (user_id = (select auth.uid()));

-- ── Réserve de titres du compte ──────────────────────────────────────────────
-- Titres écoutés (écoute de 30 s ou plus, ou sans durée connue) ou likés. Pour
-- chacun : BPM, volume, genres du premier artiste, année de sortie, like, écoutes
-- en tout, la nuit (23 h à 5 h, heure de Paris) et sur les 6 derniers mois.
create function public.meloflow_reserve()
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
      'recent', coalesce(e.recent, 0)
    )), '[]'::jsonb)
  ) into resultat
  from ids
  join meloflow_tracks t on t.id = ids.track_id
  left join ecoutes e on e.track_id = t.id
  left join likes l on l.track_id = t.id;

  return resultat;
end;
$$;

revoke all on function public.meloflow_reserve() from public, anon;
grant execute on function public.meloflow_reserve() to authenticated;

-- ── Avancement : volume en plus ──────────────────────────────────────────────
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
    'titres_energie', (select count(*) from meloflow_tracks where volume is not null or bpm is not null)
  );
$$;

revoke all on function public.meloflow_enrichissement() from public, anon;
grant execute on function public.meloflow_enrichissement() to authenticated;
