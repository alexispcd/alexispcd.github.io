-- Lot M4 de Meloflow : genres des artistes (MusicBrainz, et Spotify quand il en
-- donne) et tempo des titres (BPM de Deezer), lus petit à petit par la fonction
-- meloflow (action `enrichir`, cron meloflow-enrichir). Statistiques Genres et
-- Tempo, genres et BPM des candidats de la playlist du mois.

-- ── Titres : BPM de Deezer ────────────────────────────────────────────────────
alter table public.meloflow_tracks
  add column bpm numeric(5, 1) null check (bpm is null or bpm > 0),
  add column deezer_lu_le timestamptz null;

-- ── Artistes : genres ─────────────────────────────────────────────────────────
-- Genres réunis, ceux de Spotify d'abord, sans doublon, 6 au plus.
create function public.meloflow_unir_genres(p_spotify text[], p_mb text[])
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(x.g order by x.o), '{}')
  from (
    select distinct on (u.g) u.g, u.o
    from unnest(coalesce(p_spotify, '{}') || coalesce(p_mb, '{}')) with ordinality as u(g, o)
    where coalesce(u.g, '') <> ''
    order by u.g, u.o
  ) x
  where x.o <= 64
$$;

alter table public.meloflow_artists
  add column mbid text null,
  add column genres_spotify text[] not null default '{}',
  add column genres_mb text[] not null default '{}',
  add column genres_lu_le timestamptz null,
  add column genres text[] generated always as ((public.meloflow_unir_genres(genres_spotify, genres_mb))[1:6]) stored;

-- ── À lire, les plus écoutés d'abord (service_role) ──────────────────────────
-- Artistes sans genres lus, avec l'ISRC d'un de leurs titres (où ils sont en
-- premier de préférence), pour retrouver l'artiste sur MusicBrainz.
create function public.meloflow_artistes_sans_genres(p_limite integer)
returns table (id text, nom text, isrc text)
language sql
stable
security definer
set search_path = public
as $$
  with ecoutes as (
    select track_id, count(*) as n from meloflow_plays group by track_id
  ),
  liens as (
    select ar.id, ar.nom, t.isrc, a.ord, coalesce(e.n, 0) as n
    from meloflow_tracks t
    cross join lateral jsonb_array_elements(t.artistes) with ordinality as a(v, ord)
    join meloflow_artists ar on ar.id = a.v->>'id'
    left join ecoutes e on e.track_id = t.id
    where ar.genres_lu_le is null
  ),
  choisis as (
    select distinct on (l.id) l.id, l.nom, l.isrc, sum(l.n) over (partition by l.id) as total
    from liens l
    order by l.id, (l.isrc is null), l.ord, l.n desc
  )
  select c.id, c.nom, c.isrc from choisis c order by c.total desc, c.id limit p_limite;
$$;

revoke all on function public.meloflow_artistes_sans_genres(integer) from public, anon, authenticated;
grant execute on function public.meloflow_artistes_sans_genres(integer) to service_role;

-- Titres avec un ISRC et sans BPM lu.
create function public.meloflow_titres_sans_bpm(p_limite integer)
returns table (id text, isrc text)
language sql
stable
security definer
set search_path = public
as $$
  select t.id, t.isrc
  from meloflow_tracks t
  left join (select track_id, count(*) as n from meloflow_plays group by track_id) e on e.track_id = t.id
  where t.deezer_lu_le is null and t.isrc is not null
  order by coalesce(e.n, 0) desc, t.id
  limit p_limite;
$$;

revoke all on function public.meloflow_titres_sans_bpm(integer) from public, anon, authenticated;
grant execute on function public.meloflow_titres_sans_bpm(integer) to service_role;

-- Avancement, pour la page Réglages.
create function public.meloflow_enrichissement()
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
    'titres_bpm', (select count(*) from meloflow_tracks where bpm is not null)
  );
$$;

revoke all on function public.meloflow_enrichissement() from public, anon;
grant execute on function public.meloflow_enrichissement() to authenticated;

-- Photos et genres Spotify relus à la prochaine synchro (les genres n'étaient pas gardés).
update public.meloflow_artists set lu_le = '2000-01-01';

-- ── Cron : enrichissement toutes les 30 minutes (minutes 22 et 52) ──────────
-- Même appel que meloflow-collecte (clé du coffre taches_service_role).
select cron.schedule(
  'meloflow-enrichir',
  '22,52 * * * *',
  $cron$
  select net.http_post(
    url := 'https://fdijofhfrtsipsjxinbo.supabase.co/functions/v1/meloflow',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        select decrypted_secret from vault.decrypted_secrets where name = 'taches_service_role'
      )
    ),
    body := '{"action":"enrichir"}'::jsonb,
    timeout_milliseconds := 120000
  );
  $cron$
);

-- ── Statistiques : Genres et Tempo ───────────────────────────────────────────
create or replace function public.meloflow_stats(p_type text, p_debut date default null)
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
  f date;
  debut timestamptz;
  fin timestamptz;
  debut_prec timestamptz;
  ms_prec bigint;
  resultat jsonb;
begin
  if uid is null then
    raise exception 'Non authentifié' using errcode = '28000';
  end if;

  if p_type = 'mois' then
    d := date_trunc('month', coalesce(p_debut, (now() at time zone tz)::date))::date;
    f := (d + interval '1 month')::date;
    debut_prec := (d - interval '1 month')::timestamp at time zone tz;
  elsif p_type = 'annee' then
    d := date_trunc('year', coalesce(p_debut, (now() at time zone tz)::date))::date;
    f := (d + interval '1 year')::date;
    debut_prec := (d - interval '1 year')::timestamp at time zone tz;
  elsif p_type = 'tout' then
    d := '1900-01-01';
    f := '2200-01-01';
    debut_prec := null;
  else
    raise exception 'Période inconnue' using errcode = '22023';
  end if;
  debut := d::timestamp at time zone tz;
  fin := f::timestamp at time zone tz;

  if debut_prec is not null then
    select coalesce(sum(coalesce(p.ms_ecoute, t.duree_ms, 0)), 0) into ms_prec
    from meloflow_plays p join meloflow_tracks t on t.id = p.track_id
    where p.user_id = uid and p.ecoute_le >= debut_prec and p.ecoute_le < debut
      and (p.ms_ecoute is null or p.ms_ecoute >= 30000);
  end if;

  with ecoutes as (
    select p.track_id, p.ecoute_le, coalesce(p.ms_ecoute, t.duree_ms, 0)::bigint as ms
    from meloflow_plays p join meloflow_tracks t on t.id = p.track_id
    where p.user_id = uid and p.ecoute_le >= debut and p.ecoute_le < fin
      and (p.ms_ecoute is null or p.ms_ecoute >= 30000)
  ),
  premieres as (
    select track_id, min(ecoute_le) as premiere
    from meloflow_plays
    where user_id = uid and (ms_ecoute is null or ms_ecoute >= 30000)
    group by track_id
  ),
  par_titre as (
    select e.track_id, count(*) as n, sum(e.ms) as ms
    from ecoutes e group by e.track_id
  ),
  par_artiste as (
    select x.nom, x.n, x.ms, ar.image
    from (
      select a->>'nom' as nom, count(*) as n, sum(e.ms) as ms, max(a->>'id') as artiste_id
      from ecoutes e
      join meloflow_tracks t on t.id = e.track_id
      cross join lateral jsonb_array_elements(t.artistes) as a
      where coalesce(a->>'nom', '') <> ''
      group by a->>'nom'
    ) x
    left join meloflow_artists ar on ar.id = x.artiste_id
  ),
  serie as (
    select
      case p_type
        when 'mois' then to_char(e.ecoute_le at time zone tz, 'YYYY-MM-DD')
        when 'annee' then to_char(e.ecoute_le at time zone tz, 'YYYY-MM')
        else to_char(e.ecoute_le at time zone tz, 'YYYY')
      end as cle,
      sum(e.ms) as ms
    from ecoutes e group by 1
  ),
  -- Genres : ceux du premier artiste de chaque titre ; un titre compte pour
  -- chacun de ses genres (les parts ne s'additionnent pas à 100 %).
  avec_genres as (
    select e.ms, ar.genres
    from ecoutes e
    join meloflow_tracks t on t.id = e.track_id
    join meloflow_artists ar on ar.id = t.artistes->0->>'id'
    where cardinality(ar.genres) > 0
  ),
  par_genre as (
    select g as nom, sum(ag.ms) as ms
    from avec_genres ag cross join lateral unnest(ag.genres) as g
    group by g
  ),
  -- Tempo : BPM Deezer du titre, par tranche de 10.
  avec_bpm as (
    select t.bpm
    from ecoutes e join meloflow_tracks t on t.id = e.track_id
    where t.bpm is not null
  ),
  chaleur as (
    select extract(isodow from e.ecoute_le at time zone tz)::int as jour,
           extract(hour from e.ecoute_le at time zone tz)::int as heure,
           count(*) as n
    from ecoutes e group by 1, 2
  )
  select jsonb_build_object(
    'type', p_type,
    'debut', d,
    'premiere', (select min(ecoute_le) from meloflow_plays where user_id = uid),
    'ecoutes', (select count(*) from ecoutes),
    'ms', (select coalesce(sum(ms), 0) from ecoutes),
    'ms_prec', ms_prec,
    'titres', (select count(*) from par_titre),
    'artistes', (select count(*) from par_artiste),
    'decouvertes', (select count(*) from premieres where premiere >= debut and premiere < fin),
    'top_titres', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'nom', t.nom, 'artistes', t.artistes, 'image', t.album_image, 'ecoutes', pt.n, 'ms', pt.ms
      ) order by pt.n desc, pt.ms desc, t.nom)
      from (select * from par_titre order by n desc, ms desc limit 50) pt
      join meloflow_tracks t on t.id = pt.track_id
    ), '[]'::jsonb),
    'top_artistes', coalesce((
      select jsonb_agg(jsonb_build_object('nom', pa.nom, 'image', pa.image, 'ecoutes', pa.n, 'ms', pa.ms) order by pa.ms desc, pa.nom)
      from (select * from par_artiste order by ms desc limit 50) pa
    ), '[]'::jsonb),
    'serie', coalesce((select jsonb_agg(jsonb_build_object('cle', cle, 'ms', ms) order by cle) from serie), '[]'::jsonb),
    'genres', coalesce((
      select jsonb_agg(jsonb_build_object('nom', pg.nom, 'ms', pg.ms) order by pg.ms desc, pg.nom)
      from (select * from par_genre order by ms desc, nom limit 8) pg
    ), '[]'::jsonb),
    'genres_ms', (select coalesce(sum(ms), 0) from avec_genres),
    'tempo', coalesce((
      select jsonb_agg(jsonb_build_array(tranche, n) order by tranche)
      from (select (floor(bpm / 10) * 10)::int as tranche, count(*) as n from avec_bpm group by 1) x
    ), '[]'::jsonb),
    'tempo_ecoutes', (select count(*) from avec_bpm),
    'tempo_median', (select round(percentile_cont(0.5) within group (order by bpm))::int from avec_bpm),
    'chaleur', coalesce((select jsonb_agg(jsonb_build_array(jour, heure, n)) from chaleur), '[]'::jsonb)
  ) into resultat;

  return resultat;
end;
$$;

revoke all on function public.meloflow_stats(text, date) from public, anon;
grant execute on function public.meloflow_stats(text, date) to authenticated;

-- ── Candidats : BPM et genres du premier artiste ─────────────────────────────
create or replace function public.meloflow_candidats(p_mois date)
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
      t.id, t.nom, t.artistes, t.album_image as image, t.duree_ms, t.bpm,
      coalesce((select ar.genres from meloflow_artists ar where ar.id = t.artistes->0->>'id'), '{}') as genres,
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
