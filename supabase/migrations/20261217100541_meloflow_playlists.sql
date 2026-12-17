-- Lot M3 de Meloflow : playlist du mois.
-- meloflow_candidats donne les titres d'un mois avec de quoi les noter (le score et
-- la sélection sont calculés dans l'app, src/meloflow/playlist.js) ; la fonction
-- meloflow crée ou met à jour la playlist sur Spotify et l'enregistre ici.

-- ── Playlists créées, une par compte et par mois ─────────────────────────────
create table public.meloflow_playlists (
  user_id     uuid not null references auth.users(id) on delete cascade,
  mois        date not null check (extract(day from mois) = 1),
  spotify_id  text not null,
  nom         text not null,
  titres      jsonb not null default '[]'::jsonb, -- ids Spotify, dans l'ordre de la playlist
  pochettes   jsonb not null default '[]'::jsonb, -- 4 pochettes d'album au plus, pour la mosaïque
  reglages    jsonb not null default '{}'::jsonb,
  cree_le     timestamptz not null default now(),
  maj_le      timestamptz not null default now(),
  primary key (user_id, mois)
);

alter table public.meloflow_playlists enable row level security;
revoke all on public.meloflow_playlists from anon, authenticated;
grant select on public.meloflow_playlists to authenticated;
grant select, insert, update, delete on public.meloflow_playlists to service_role;
create policy meloflow_playlists_lecture on public.meloflow_playlists for select to authenticated using (user_id = (select auth.uid()));

-- ── Candidats d'un mois ──────────────────────────────────────────────────────
-- Titres écoutés dans le mois (écoute de 30 s ou plus, ou sans durée connue) et
-- titres likés dans le mois. Pour chacun : écoutes et temps du mois, écoutes
-- passées (skip, export seulement), écoutes hors du mois (pour l'habitude), première
-- écoute du mois, découverte (première écoute de tout l'historique) et like du mois.
create function public.meloflow_candidats(p_mois date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  tz constant text := 'Europe/Paris';
  d date;
  debut timestamptz;
  fin timestamptz;
  resultat jsonb;
begin
  if uid is null then
    raise exception 'Non authentifié' using errcode = '28000';
  end if;
  d := date_trunc('month', coalesce(p_mois, (now() at time zone tz)::date))::date;
  debut := d::timestamp at time zone tz;
  fin := (d + interval '1 month')::timestamp at time zone tz;

  with valides as (
    select p.track_id, p.ecoute_le, coalesce(p.ms_ecoute, t.duree_ms, 0)::bigint as ms
    from meloflow_plays p join meloflow_tracks t on t.id = p.track_id
    where p.user_id = uid and (p.ms_ecoute is null or p.ms_ecoute >= 30000)
  ),
  du_mois as (
    select track_id, count(*) as n, sum(ms) as ms, min(ecoute_le) as premiere
    from valides where ecoute_le >= debut and ecoute_le < fin
    group by track_id
  ),
  passes as (
    select track_id, count(*) as n
    from meloflow_plays
    where user_id = uid and passe is true and ecoute_le >= debut and ecoute_le < fin
    group by track_id
  ),
  likes as (
    select track_id, ajoute_le from meloflow_likes
    where user_id = uid and ajoute_le >= debut and ajoute_le < fin
  ),
  retenus as (
    (select track_id from du_mois order by n desc, ms desc limit 400)
    union
    (select track_id from likes order by ajoute_le limit 200)
  ),
  candidats as (
    select
      t.id, t.nom, t.artistes, t.album_image as image, t.duree_ms,
      coalesce(m.n, 0) as n,
      coalesce(m.ms, 0) as ms,
      coalesce(s.n, 0) as passes,
      (select count(*) from valides v where v.track_id = t.id) - coalesce(m.n, 0) as autres,
      m.premiere,
      (m.premiere is not null and not exists (
        select 1 from valides v where v.track_id = t.id and v.ecoute_le < debut
      )) as decouverte,
      l.ajoute_le as like_le
    from retenus r
    join meloflow_tracks t on t.id = r.track_id
    left join du_mois m on m.track_id = r.track_id
    left join passes s on s.track_id = r.track_id
    left join likes l on l.track_id = r.track_id
  )
  select jsonb_build_object(
    'mois', d,
    'premiere', (select min(ecoute_le) from meloflow_plays where user_id = uid),
    'premier_like', (select min(ajoute_le) from meloflow_likes where user_id = uid),
    'mois_actifs', (
      select count(distinct date_trunc('month', ecoute_le at time zone tz))
      from valides where ecoute_le < debut or ecoute_le >= fin
    ),
    'ecoutes', (select coalesce(sum(n), 0) from du_mois),
    'likes', (select count(*) from likes),
    'candidats', coalesce((select jsonb_agg(to_jsonb(c)) from candidats c), '[]'::jsonb),
    'playlist', (
      select to_jsonb(pl) - 'user_id' from meloflow_playlists pl where pl.user_id = uid and pl.mois = d
    ),
    'precedente', (
      select jsonb_build_object('mois', pl.mois, 'titres', pl.titres)
      from meloflow_playlists pl where pl.user_id = uid and pl.mois = (d - interval '1 month')::date
    )
  ) into resultat;
  return resultat;
end;
$$;

revoke all on function public.meloflow_candidats(date) from public, anon;
grant execute on function public.meloflow_candidats(date) to authenticated;
