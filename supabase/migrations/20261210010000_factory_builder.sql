begin;

create function public.valid_factory_layout(layout jsonb, width integer, height integer)
returns boolean language plpgsql immutable set search_path = '' as $$
declare machine jsonb; ids text[] := '{}'; cells text[] := '{}'; cell text;
begin
  if jsonb_typeof(layout) <> 'array' then return false; end if;
  if jsonb_array_length(layout) > width * height then return false; end if;
  for machine in select value from jsonb_array_elements(layout) loop
    if jsonb_typeof(machine) <> 'object'
      or not (machine ?& array['id','type','x','y','rotation','label'])
      or jsonb_typeof(machine->'id') <> 'string'
      or length(machine->>'id') not between 1 and 100
      or jsonb_typeof(machine->'type') <> 'string'
      or machine->>'type' not in ('conveyor','press','assembler','storage')
      or jsonb_typeof(machine->'label') <> 'string'
      or length(machine->>'label') not between 1 and 60
      or jsonb_typeof(machine->'x') <> 'number'
      or jsonb_typeof(machine->'y') <> 'number'
      or (machine->>'x') !~ '^[0-9]+$'
      or (machine->>'y') !~ '^[0-9]+$'
      or (machine->>'x')::numeric >= width
      or (machine->>'y')::numeric >= height
      or jsonb_typeof(machine->'rotation') <> 'number'
      or machine->>'rotation' not in ('0','90','180','270')
    then return false; end if;
    cell := (machine->>'x') || ',' || (machine->>'y');
    if machine->>'id' = any(ids) or cell = any(cells) then return false; end if;
    ids := array_append(ids, machine->>'id');
    cells := array_append(cells, cell);
  end loop;
  return true;
end;
$$;

create table public.user_factories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  grid_width integer not null default 12 check (grid_width between 4 and 24),
  grid_height integer not null default 8 check (grid_height between 4 and 24),
  layout jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (public.valid_factory_layout(layout, grid_width, grid_height))
);
create index user_factories_owner_id_idx on public.user_factories(owner_id);

create function public.touch_user_factory() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
create trigger user_factory_updated before update on public.user_factories
for each row execute function public.touch_user_factory();

alter table public.user_factories enable row level security;
revoke all on public.user_factories from anon, authenticated;
grant select, delete on public.user_factories to authenticated;
grant insert(name, layout), update(name, layout) on public.user_factories to authenticated;
grant all on public.user_factories to service_role;
create policy own_factories on public.user_factories for all to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

commit;
