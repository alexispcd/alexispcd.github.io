-- Meloflow : limiter le classement par le modèle aux titres importés assez écoutés.
--
-- L'import de l'historique Spotify a ajouté environ 10 000 titres, dont la
-- plupart n'ont été écoutés qu'une ou deux fois. Chaque titre classé coûte : un
-- titre connu seulement par l'export n'est donc classé qu'à partir de 3 écoutes
-- de 30 secondes ou plus (même définition d'une écoute que les Stats). Choix
-- d'Alexis du 23 décembre 2026.
--
-- Rien ne change pour les autres titres : liké, écouté depuis la connexion à
-- Spotify (source « api ») ou sans écoute, un titre est classé comme avant. Les
-- classements déjà faits restent. Même signature, mêmes droits, même ordre.

create or replace function public.meloflow_titres_a_classer(p_limite integer)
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
  left join (
    select track_id,
           count(*) as n,
           count(*) filter (where ms_ecoute is null or ms_ecoute >= 30000) as valides,
           bool_and(source = 'export') as importe
    from meloflow_plays
    group by track_id
  ) e on e.track_id = t.id
  left join (select track_id, 1 as l from meloflow_likes group by track_id) k on k.track_id = t.id
  where not exists (select 1 from meloflow_classement c where c.track_id = t.id)
    and (k.l is not null or e.importe is not true or e.valides >= 3)
  order by coalesce(e.n, 0) + coalesce(k.l, 0) * 2 desc, t.id
  limit p_limite;
$$;

revoke all on function public.meloflow_titres_a_classer(integer) from public, anon, authenticated;
grant execute on function public.meloflow_titres_a_classer(integer) to service_role;
