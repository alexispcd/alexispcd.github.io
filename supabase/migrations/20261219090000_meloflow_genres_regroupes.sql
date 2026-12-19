-- Meloflow : 26 genres regroupés en 12 (choix d'Alexis du 19 décembre 2026,
-- maquette meloflow/maquette-genres.png). Les classements existants passent dans
-- le nouveau genre sans rappeler le modèle ; les Stats (Genres) et le filtre de
-- genres du créateur du mois lisent désormais les genres du classement des
-- titres au lieu de ceux de l'artiste.

-- ── Conversion des classements ──────────────────────────────────────────────
-- trap, cloud rap et boom bap vont au rap US si le titre est en rap US sans être
-- en rap FR, sinon au rap FR. Doublons retirés, ordre gardé (le plus juste en premier).
create function pg_temp.meloflow_regrouper(p_genres text[])
returns text[]
language sql
immutable
as $$
  select coalesce(array_agg(g order by premier), '{}')
  from (
    select g, min(ord) as premier
    from (
      select
        case
          when v in ('trap', 'cloud-rap', 'boom-bap')
            then case when 'rap-us' = any(p_genres) and not 'rap-fr' = any(p_genres) then 'rap-us' else 'rap-fr' end
          when v = 'rnb-fr' then 'rnb'
          when v in ('afro', 'latino', 'dancehall', 'reggae') then 'afro-latino'
          when v = 'variete' then 'chanson'
          when v = 'indie' then 'rock'
          when v in ('house', 'lofi') then 'electro'
          when v in ('funk', 'soul', 'jazz') then 'soul-jazz'
          when v = 'classique' then 'autre'
          else v
        end as g,
        ord
      from unnest(p_genres) with ordinality as x(v, ord)
    ) y
    group by g
  ) z
$$;

update public.meloflow_classement
set genres = pg_temp.meloflow_regrouper(genres)
where genres is distinct from pg_temp.meloflow_regrouper(genres);

update public.meloflow_classement_perso
set genres = pg_temp.meloflow_regrouper(genres)
where genres is distinct from pg_temp.meloflow_regrouper(genres);

-- ── Statistiques : genres du classement ─────────────────────────────────────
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
  -- Genres : ceux du classement du titre (le tien l'emporte sur celui du
  -- modèle) ; un titre compte pour chacun de ses genres (les parts ne
  -- s'additionnent pas à 100 %).
  avec_genres as (
    select e.ms, coalesce(cp.genres, c.genres) as genres
    from ecoutes e
    left join meloflow_classement c on c.track_id = e.track_id
    left join meloflow_classement_perso cp on cp.user_id = uid and cp.track_id = e.track_id
    where coalesce(cp.genres, c.genres) is not null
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

-- ── Candidats : genres du classement ────────────────────────────────────────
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
      coalesce(
        (select cp.genres from meloflow_classement_perso cp where cp.user_id = uid and cp.track_id = t.id),
        (select c.genres from meloflow_classement c where c.track_id = t.id),
        '{}'
      ) as genres,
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
