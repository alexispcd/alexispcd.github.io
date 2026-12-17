-- Meloflow : photos des artistes, lues sur GET /artists par la fonction meloflow.
-- Les tops d'artistes de meloflow_stats prennent cette photo au lieu d'une pochette.

create table public.meloflow_artists (
  id     text primary key,       -- id Spotify de l'artiste
  nom    text null,
  image  text null,              -- photo la plus proche de 300 px, null si Spotify n'en a pas
  lu_le  timestamptz not null default now()
);

alter table public.meloflow_artists enable row level security;
revoke all on public.meloflow_artists from anon, authenticated;
grant select on public.meloflow_artists to authenticated;
grant select, insert, update, delete on public.meloflow_artists to service_role;
create policy meloflow_artists_lecture on public.meloflow_artists for select to authenticated using (true);

-- Artistes des titres à lire : sans ligne, ou lus avant p_avant.
create function public.meloflow_artistes_a_lire(p_avant timestamptz, p_limite integer)
returns table (id text)
language sql
stable
security definer
set search_path = public
as $$
  select distinct a->>'id' as id
  from meloflow_tracks t
  cross join lateral jsonb_array_elements(t.artistes) as a
  where coalesce(a->>'id', '') <> ''
    and not exists (
      select 1 from meloflow_artists ar where ar.id = a->>'id' and ar.lu_le >= p_avant
    )
  limit p_limite;
$$;

revoke all on function public.meloflow_artistes_a_lire(timestamptz, integer) from public, anon, authenticated;
grant execute on function public.meloflow_artistes_a_lire(timestamptz, integer) to service_role;

-- meloflow_stats : photo de l'artiste (meloflow_artists) dans top_artistes.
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
    'chaleur', coalesce((select jsonb_agg(jsonb_build_array(jour, heure, n)) from chaleur), '[]'::jsonb)
  ) into resultat;

  return resultat;
end;
$$;

revoke all on function public.meloflow_stats(text, date) from public, anon;
grant execute on function public.meloflow_stats(text, date) to authenticated;
