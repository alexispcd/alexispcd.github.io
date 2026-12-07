-- Module Repas : PWA séparée (/repas/) pour planifier les repas d'un foyer et
-- tenir sa liste de courses. Les données appartiennent à un foyer partagé par
-- ses membres, pas à un compte : chaque table porte household_id et la RLS
-- vérifie que le compte est membre du foyer. Les membres d'un foyer sont posés à
-- la main (service_role), comme le rôle admin : aucune écriture du front sur
-- meal_households ni meal_household_members.
-- Le front écrit directement sous RLS (pas d'Edge Function : ni IA ni secret),
-- et place les parts par la fonction meal_place_portions, en une transaction.

-- ── Foyers ───────────────────────────────────────────────────────────────────
create table public.meal_households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);

-- Un compte appartient à un seul foyer.
create table public.meal_household_members (
  household_id uuid not null references public.meal_households(id) on delete cascade,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

-- ── Plats ────────────────────────────────────────────────────────────────────
-- id fourni par le client (uuid) pour rejouer une création faite hors ligne
-- sans doublon. jow_recipe_id : recipeId du lien Jow, sinon son slug.
create table public.meal_dishes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.meal_households(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  jow_url text null check (char_length(jow_url) <= 500),
  jow_recipe_id text null check (char_length(jow_recipe_id) <= 120),
  usual_portions smallint not null default 4 check (usual_portions between 1 and 20),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, id)
);
create index meal_dishes_household_idx on public.meal_dishes (household_id);

-- ── À cuisiner ───────────────────────────────────────────────────────────────
-- Intention : un plat prévu, avec ses parts pas encore placées. La ligne est
-- supprimée quand toutes ses parts sont placées.
create table public.meal_to_cook (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.meal_households(id) on delete cascade,
  dish_id uuid not null,
  portions smallint not null check (portions between 1 and 40),
  position double precision not null default extract(epoch from now()),
  created_at timestamptz not null default now(),
  foreign key (household_id, dish_id) references public.meal_dishes(household_id, id) on delete cascade
);
create index meal_to_cook_household_idx on public.meal_to_cook (household_id);
create index meal_to_cook_dish_idx on public.meal_to_cook (household_id, dish_id);

-- ── Repas ────────────────────────────────────────────────────────────────────
-- Un créneau (jour local, midi ou soir), créé seulement quand on y pose quelque
-- chose. places : nombre de parts attendues (2 par défaut, plus avec des invités).
-- eaten_out : repas pris dehors, sans part.
create table public.meal_slots (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.meal_households(id) on delete cascade,
  day date not null,
  moment text not null check (moment in ('lunch', 'dinner')),
  places smallint not null default 2 check (places between 1 and 12),
  eaten_out boolean not null default false,
  created_at timestamptz not null default now(),
  unique (household_id, day, moment),
  unique (household_id, id)
);

-- Une ligne par plat dans un créneau. source : cuisiné pour l'occasion
-- (cooked) ou sorti du congélateur (freezer). Un plat compte comme fait dès que
-- le jour de son créneau est passé : aucune colonne dédiée.
create table public.meal_slot_portions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.meal_households(id) on delete cascade,
  slot_id uuid not null,
  dish_id uuid not null,
  portions smallint not null check (portions between 1 and 12),
  source text not null check (source in ('cooked', 'freezer')),
  created_at timestamptz not null default now(),
  unique (slot_id, dish_id, source),
  foreign key (household_id, slot_id) references public.meal_slots(household_id, id) on delete cascade,
  foreign key (household_id, dish_id) references public.meal_dishes(household_id, id) on delete cascade
);
create index meal_slot_portions_household_idx on public.meal_slot_portions (household_id);
create index meal_slot_portions_dish_idx on public.meal_slot_portions (household_id, dish_id);

-- ── Congélateur ──────────────────────────────────────────────────────────────
-- Un lot de parts daté (jour local d'entrée) ; les parts sortent du plus ancien
-- lot d'abord. Un lot vide est supprimé.
create table public.meal_freezer (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.meal_households(id) on delete cascade,
  dish_id uuid not null,
  portions smallint not null check (portions between 1 and 40),
  frozen_on date not null default ((now() at time zone 'Europe/Paris')::date),
  created_at timestamptz not null default now(),
  foreign key (household_id, dish_id) references public.meal_dishes(household_id, id) on delete cascade
);
create index meal_freezer_dish_idx on public.meal_freezer (household_id, dish_id, frozen_on);

-- ── Courses ──────────────────────────────────────────────────────────────────
create table public.shopping_aisles (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.meal_households(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  position smallint not null,
  unique (household_id, id)
);
create index shopping_aisles_household_idx on public.shopping_aisles (household_id, position);

create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.meal_households(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  quantity numeric(8, 2) null check (quantity > 0),
  unit text null check (unit in ('pce', 'g', 'kg', 'mL', 'cL', 'L', 'boîte', 'sachet', 'paquet', 'bouteille', 'botte', 'tranche')),
  aisle_id uuid not null,
  checked boolean not null default false,
  checked_at timestamptz null,
  updated_by uuid null default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shopping_items_checked_at check (checked = (checked_at is not null)),
  constraint shopping_items_unit_needs_quantity check (unit is null or quantity is not null),
  foreign key (household_id, aisle_id) references public.shopping_aisles(household_id, id) on delete cascade
);
create index shopping_items_household_idx on public.shopping_items (household_id);
create index shopping_items_aisle_idx on public.shopping_items (household_id, aisle_id);

-- Articles déjà achetés : suggestions et rayon habituel. name_key : nom
-- normalisé (minuscules, sans accents, œ en oe), calculé par le front.
create table public.shopping_known_items (
  household_id uuid not null references public.meal_households(id) on delete cascade,
  name_key text not null check (char_length(name_key) between 1 and 120),
  name text not null check (char_length(name) between 1 and 120),
  aisle_id uuid not null,
  used_at timestamptz not null default now(),
  primary key (household_id, name_key),
  foreign key (household_id, aisle_id) references public.shopping_aisles(household_id, id) on delete cascade
);

-- Rayons par défaut, posés à la création d'un foyer.
create function private.meal_seed_aisles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.shopping_aisles (household_id, name, position)
  select new.id, a.name, a.position
  from unnest(array['Fruits et légumes', 'Frais', 'Viande et poisson', 'Épicerie', 'Surgelés', 'Boissons', 'Hygiène', 'Maison'])
    with ordinality as a(name, position);
  return new;
end;
$$;
revoke all on function private.meal_seed_aisles() from public, anon, authenticated;

create trigger meal_households_seed_aisles
after insert on public.meal_households
for each row execute function private.meal_seed_aisles();

-- updated_at tenu par la base.
create function private.meal_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.meal_touch_updated_at() from public, anon, authenticated;

create trigger meal_dishes_touch before update on public.meal_dishes
for each row execute function private.meal_touch_updated_at();
create trigger shopping_items_touch before update on public.shopping_items
for each row execute function private.meal_touch_updated_at();

-- ── RLS et droits ────────────────────────────────────────────────────────────
alter table public.meal_households enable row level security;
alter table public.meal_household_members enable row level security;
alter table public.meal_dishes enable row level security;
alter table public.meal_to_cook enable row level security;
alter table public.meal_slots enable row level security;
alter table public.meal_slot_portions enable row level security;
alter table public.meal_freezer enable row level security;
alter table public.shopping_aisles enable row level security;
alter table public.shopping_items enable row level security;
alter table public.shopping_known_items enable row level security;

revoke all on public.meal_households, public.meal_household_members, public.meal_dishes,
  public.meal_to_cook, public.meal_slots, public.meal_slot_portions, public.meal_freezer,
  public.shopping_aisles, public.shopping_items, public.shopping_known_items
  from anon, authenticated;

-- Foyer et membres : lecture seule, écriture par la service_role.
grant select on public.meal_households, public.meal_household_members to authenticated;

create policy "Membres : lecture de sa ligne"
  on public.meal_household_members for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Foyer : lecture par ses membres"
  on public.meal_households for select to authenticated
  using (id in (select m.household_id from public.meal_household_members m where m.user_id = (select auth.uid())));

-- Données du foyer : lecture et écriture par ses membres. Les rayons restent
-- en lecture seule tant que leur gestion n'existe pas.
grant select, insert, update, delete on public.meal_dishes, public.meal_to_cook,
  public.meal_slots, public.meal_slot_portions, public.meal_freezer,
  public.shopping_items, public.shopping_known_items to authenticated;
grant select on public.shopping_aisles to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['meal_dishes', 'meal_to_cook', 'meal_slots', 'meal_slot_portions',
    'meal_freezer', 'shopping_aisles', 'shopping_items', 'shopping_known_items']
  loop
    execute format(
      'create policy "Foyer : membres" on public.%I for all to authenticated
         using (household_id in (select m.household_id from public.meal_household_members m where m.user_id = (select auth.uid())))
         with check (household_id in (select m.household_id from public.meal_household_members m where m.user_id = (select auth.uid())))',
      t);
  end loop;
end;
$$;

-- ── Placement des parts ──────────────────────────────────────────────────────
-- Pose les parts d'un plat sur un ou plusieurs créneaux, en une transaction.
-- p_placements : [{ "day": "2026-12-08", "moment": "dinner", "portions": 2 }].
-- p_from : 'to_cook' (retire les parts de la ligne p_to_cook_id, supprimée à 0),
-- 'freezer' (retire du plus ancien lot, erreur s'il en manque) ou 'direct'.
-- security invoker : la RLS s'applique, un compte ne touche que son foyer.
create function public.meal_place_portions(
  p_dish_id uuid,
  p_placements jsonb,
  p_from text,
  p_to_cook_id uuid default null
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
  if p_from not in ('to_cook', 'freezer', 'direct') then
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

  if p_from = 'to_cook' then
    update public.meal_to_cook set portions = portions - v_total
    where id = p_to_cook_id and dish_id = p_dish_id and portions > v_total;
    if not found then
      delete from public.meal_to_cook where id = p_to_cook_id and dish_id = p_dish_id;
    end if;
  elsif p_from = 'freezer' then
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
revoke all on function public.meal_place_portions(uuid, jsonb, text, uuid) from public, anon;
grant execute on function public.meal_place_portions(uuid, jsonb, text, uuid) to authenticated;

-- ── Temps réel ───────────────────────────────────────────────────────────────
alter publication supabase_realtime add table public.meal_dishes, public.meal_to_cook,
  public.meal_slots, public.meal_slot_portions, public.meal_freezer, public.shopping_items;
