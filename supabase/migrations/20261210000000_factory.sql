begin;
create table public.factories (
 id uuid primary key default gen_random_uuid(), name text not null
);
create table public.factory_assets (
 id uuid primary key default gen_random_uuid(), name text not null, source_url text, license text
);
create table public.machines (
 id uuid primary key default gen_random_uuid(), factory_id uuid not null references public.factories, asset_id uuid references public.factory_assets, name text not null, status text not null default 'idle' check(status in ('idle','running','failed'))
);
create table public.inventory (
 factory_id uuid not null references public.factories, item text not null, location text not null check(location in ('input','output')), quantity integer not null check(quantity >= 0), primary key(factory_id,item,location)
);
create table public.production_orders (
 id uuid primary key default gen_random_uuid(), factory_id uuid not null references public.factories, quantity integer not null check(quantity between 1 and 5), completed integer not null default 0 check(completed >= 0 and completed <= quantity), status text not null default 'queued' check(status in ('queued','running','completed','failed')), created_at timestamptz not null default now()
);
create table public.machine_events (
 id uuid primary key, order_id uuid not null references public.production_orders, kind text not null check(kind in ('started','placed','failed')), unit_id text, created_at timestamptz not null default now(), unique(order_id,unit_id), check(kind <> 'placed' or unit_id is not null)
);
-- Orders also act as the command queue; order ID identifies the execution run.
create function public.claim_order() returns setof public.production_orders
language sql security invoker set search_path = '' as $$
 update public.production_orders set status='running'
 where id = (select id from public.production_orders where status='queued' order by created_at,id limit 1 for update skip locked)
 returning *;
$$;
create function public.record_placement(p_event uuid,p_order uuid,p_unit text) returns void
language plpgsql security invoker set search_path = '' as $$
declare o public.production_orders%rowtype;
begin
 if p_unit is null or length(trim(p_unit))=0 then raise exception 'unit ID required'; end if;
 select * into strict o from public.production_orders where id=p_order for update;
 if exists(select 1 from public.machine_events where order_id=p_order and unit_id=p_unit and kind='placed') then return; end if;
 if o.status <> 'running' or o.completed >= o.quantity then raise exception 'order not running'; end if;
 insert into public.machine_events(id,order_id,kind,unit_id) values(p_event,p_order,'placed',p_unit);
 update public.inventory set quantity=quantity-1 where factory_id=o.factory_id and item='can' and location='input' and quantity>0;
 if not found then raise exception 'insufficient inventory'; end if;
 insert into public.inventory(factory_id,item,location,quantity) values(o.factory_id,'can','output',1)
 on conflict(factory_id,item,location) do update set quantity=public.inventory.quantity+1;
 update public.production_orders set completed=completed+1,status=case when completed+1=quantity then 'completed' else 'running' end where id=p_order;
end;
$$;
revoke execute on function public.claim_order() from public,anon,authenticated;
revoke execute on function public.record_placement(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.claim_order() to service_role;
grant execute on function public.record_placement(uuid,uuid,text) to service_role;
do $$
declare t text;
begin
 foreach t in array array['factories','factory_assets','machines','inventory','production_orders','machine_events'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon,authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('grant all on public.%I to service_role',t);
 execute format('create policy demo_read on public.%I for select to authenticated using (true)',t);
 end loop;
end $$;
grant insert(factory_id,quantity) on public.production_orders to authenticated;
create policy submit_order on public.production_orders for insert to authenticated with check(status='queued' and completed=0);
alter publication supabase_realtime add table public.production_orders,public.inventory,public.machines,public.machine_events;
insert into public.factories(id,name) values('00000000-0000-4000-8000-000000000001','Demo factory');
insert into public.factory_assets(id,name,source_url) values('00000000-0000-4000-8000-000000000002','SO-101','https://github.com/Mapped-Assembly/OpenIndustries/tree/main/benchmarks/native-render/so101');
insert into public.machines(factory_id,asset_id,name) values('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','Robot 1');
insert into public.inventory values('00000000-0000-4000-8000-000000000001','can','input',5),('00000000-0000-4000-8000-000000000001','can','output',0);
commit;
