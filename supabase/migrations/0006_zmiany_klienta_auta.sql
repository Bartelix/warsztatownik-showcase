alter table public.clients
  add constraint clients_workshop_id_id_key unique (workshop_id, id);

create table public.vehicle_client_changes (
  id                 uuid primary key default gen_random_uuid(),
  vehicle_id         uuid not null references public.vehicles (id) on delete cascade,
  workshop_id        uuid not null references public.workshops (id) on delete restrict,
  previous_client_id uuid,
  changed_at         timestamptz not null default clock_timestamp(),
  foreign key (workshop_id, previous_client_id)
    references public.clients (workshop_id, id)
    on delete set null (previous_client_id)
);

create index vehicle_client_changes_vehicle_time_idx
  on public.vehicle_client_changes (vehicle_id, changed_at);

create index vehicle_client_changes_previous_client_idx
  on public.vehicle_client_changes (workshop_id, previous_client_id)
  where previous_client_id is not null;

alter table public.vehicle_client_changes enable row level security;

revoke all on public.vehicle_client_changes from public, anon, authenticated;
grant select on public.vehicle_client_changes to authenticated;

create policy "zmiany_klienta_auta_czlonkowie" on public.vehicle_client_changes
  for select to authenticated
  using (workshop_id in (select public.current_workshop_ids()));

create function public.record_vehicle_client_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.workshop_id <> old.workshop_id then
    raise exception 'Vehicle must stay in the same workshop when changing clients';
  end if;

  insert into public.vehicle_client_changes (vehicle_id, workshop_id, previous_client_id)
  values (old.id, old.workshop_id, old.client_id);

  return new;
end;
$$;

revoke execute on function public.record_vehicle_client_change() from public, anon, authenticated;

create trigger vehicles_record_client_change
  after update of client_id on public.vehicles
  for each row
  when (old.client_id is distinct from new.client_id)
  execute function public.record_vehicle_client_change();

-- Use the same row lock as reassignment so the default repair timestamp reflects
-- which assignment was in effect when the repair was entered.
create or replace function public.set_repair_workshop_id()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  select vehicle.workshop_id into new.workshop_id
  from public.vehicles as vehicle
  where vehicle.id = new.vehicle_id
  for no key update;

  if tg_op = 'INSERT' and new.created_at = transaction_timestamp() then
    new.created_at = clock_timestamp();
  end if;

  return new;
end;
$$;
