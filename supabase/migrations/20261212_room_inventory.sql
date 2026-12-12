-- Room inventory ("where to find it") for theburland.com, in the worst-songs project's burland_tools schema.
-- Same pattern as the floor plan: one JSON document, a history of past saves, public RPCs that are
-- SECURITY DEFINER, and saves checked against the owner passcode (burland_tools.owner_ok).
-- First load: insert src/lib/inventory.json as row id = 1 (done when this was applied).

create table if not exists burland_tools.room_inventory (
  id int primary key check (id = 1),
  inventory jsonb not null,
  updated_at timestamptz not null default now()
);
create table if not exists burland_tools.room_inventory_history (
  id bigint generated always as identity primary key,
  inventory jsonb not null,
  saved_at timestamptz not null
);
alter table burland_tools.room_inventory enable row level security;
alter table burland_tools.room_inventory_history enable row level security;

-- Guest copy: public items in rooms that are open, without owner notes.
create or replace function public.inventory_get()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'inventory', jsonb_set(r.inventory, '{items}', coalesce((
      select jsonb_agg(i - 'ownerNotes' order by n)
      from jsonb_array_elements(r.inventory->'items') with ordinality as t(i, n)
      where coalesce((i->>'public')::boolean, false) and not coalesce((i->>'planned')::boolean, false)
    ), '[]'::jsonb)),
    'updated_at', r.updated_at)
  from burland_tools.room_inventory r where r.id = 1
$$;

-- Owner copy: everything.
create or replace function public.inventory_get_owner(p_passcode text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not burland_tools.owner_ok(p_passcode) then raise exception 'That passcode didn''t match.'; end if;
  return (select jsonb_build_object('inventory', inventory, 'updated_at', updated_at) from burland_tools.room_inventory where id = 1);
end $$;

create or replace function public.inventory_save(p_passcode text, p_inventory jsonb)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare t timestamptz := now();
begin
  if not burland_tools.owner_ok(p_passcode) then raise exception 'That passcode didn''t match.'; end if;
  if jsonb_typeof(p_inventory) <> 'object' or jsonb_typeof(p_inventory->'items') <> 'array'
     or jsonb_typeof(p_inventory->'categories') <> 'array' then
    raise exception 'That isn''t a Burland inventory.'; end if;
  if pg_column_size(p_inventory) > 1000000 then raise exception 'Inventory is too large.'; end if;
  insert into burland_tools.room_inventory_history(inventory, saved_at)
    select inventory, updated_at from burland_tools.room_inventory where id = 1;
  delete from burland_tools.room_inventory_history
    where id not in (select id from burland_tools.room_inventory_history order by saved_at desc limit 200);
  insert into burland_tools.room_inventory(id, inventory, updated_at) values (1, p_inventory, t)
    on conflict (id) do update set inventory = excluded.inventory, updated_at = excluded.updated_at;
  return t;
end $$;

revoke all on function public.inventory_get_owner(text) from public;
revoke all on function public.inventory_save(text, jsonb) from public;
grant execute on function public.inventory_get() to anon, authenticated;
grant execute on function public.inventory_get_owner(text) to anon, authenticated;
grant execute on function public.inventory_save(text, jsonb) to anon, authenticated;
