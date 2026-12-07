-- Repas : la liste « À cuisiner » est retirée, les plats se posent directement dans la
-- grille. meal_place_portions ne connaît plus que 'freezer' et 'direct', sans
-- p_to_cook_id, puis la table meal_to_cook est supprimée (elle quitte aussi la
-- publication Realtime). Le front ne l'appelle déjà plus qu'avec trois arguments.

drop function public.meal_place_portions(uuid, jsonb, text, uuid);

-- Pose les parts d'un plat sur un ou plusieurs créneaux, en une transaction.
-- p_placements : [{ "day": "2026-12-08", "moment": "dinner", "portions": 2 }].
-- p_from : 'freezer' (retire du plus ancien lot, erreur s'il en manque) ou 'direct'.
-- security invoker : la RLS s'applique, un compte ne touche que son foyer.
create function public.meal_place_portions(
  p_dish_id uuid,
  p_placements jsonb,
  p_from text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_household uuid;
  v_total int := 0;
  v_reste int;
  v_slot uuid;
  v_source text := case when p_from = 'freezer' then 'freezer' else 'cooked' end;
  p record;
  lot record;
begin
  if p_from not in ('freezer', 'direct') then
    raise exception 'meal_place_portions: source inconnue' using errcode = '22023';
  end if;
  if jsonb_typeof(p_placements) <> 'array' or jsonb_array_length(p_placements) = 0 then
    raise exception 'meal_place_portions: placements vides' using errcode = '22023';
  end if;

  select d.household_id into v_household from public.meal_dishes d where d.id = p_dish_id;
  if v_household is null then
    raise exception 'meal_place_portions: plat introuvable' using errcode = 'P0002';
  end if;

  for p in
    select (e->>'day')::date as day, e->>'moment' as moment, (e->>'portions')::int as portions
    from jsonb_array_elements(p_placements) e
  loop
    if p.portions is null or p.portions < 1 then
      raise exception 'meal_place_portions: parts invalides' using errcode = '22023';
    end if;
    insert into public.meal_slots (household_id, day, moment)
    values (v_household, p.day, p.moment)
    on conflict (household_id, day, moment) do update set eaten_out = false
    returning id into v_slot;

    insert into public.meal_slot_portions (household_id, slot_id, dish_id, portions, source)
    values (v_household, v_slot, p_dish_id, p.portions, v_source)
    on conflict (slot_id, dish_id, source)
      do update set portions = public.meal_slot_portions.portions + excluded.portions;

    v_total := v_total + p.portions;
  end loop;

  if p_from = 'freezer' then
    v_reste := v_total;
    for lot in
      select f.id, f.portions from public.meal_freezer f
      where f.household_id = v_household and f.dish_id = p_dish_id
      order by f.frozen_on, f.created_at
      for update
    loop
      exit when v_reste = 0;
      if lot.portions <= v_reste then
        delete from public.meal_freezer where id = lot.id;
        v_reste := v_reste - lot.portions;
      else
        update public.meal_freezer set portions = portions - v_reste where id = lot.id;
        v_reste := 0;
      end if;
    end loop;
    if v_reste > 0 then
      raise exception 'meal_place_portions: pas assez de parts au congélateur' using errcode = 'P0001';
    end if;
  end if;
end;
$$;
revoke all on function public.meal_place_portions(uuid, jsonb, text) from public, anon;
grant execute on function public.meal_place_portions(uuid, jsonb, text) to authenticated;

drop table public.meal_to_cook;
