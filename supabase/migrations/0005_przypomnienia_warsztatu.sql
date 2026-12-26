alter table public.service_reminders
  alter column vehicle_id drop not null,
  add constraint service_reminders_mileage_needs_vehicle
    check (vehicle_id is not null or due_mileage is null);

comment on column public.service_reminders.workshop_id is 'Set by the app for workshop reminders and derived from vehicle_id for vehicle reminders.';

create or replace function public.set_service_reminder_workshop_id()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  vehicle_workshop_id uuid;
begin
  if new.vehicle_id is not null then
    select workshop_id into vehicle_workshop_id
      from public.vehicles where id = new.vehicle_id;

    if vehicle_workshop_id is null or
       (new.workshop_id is not null and new.workshop_id <> vehicle_workshop_id) then
      raise exception 'Reminder and vehicle must belong to the same workshop'
        using errcode = '23514';
    end if;

    new.workshop_id = vehicle_workshop_id;
  end if;

  return new;
end;
$$;

drop trigger service_reminders_set_workshop_id on public.service_reminders;
create trigger service_reminders_set_workshop_id
  before insert or update of vehicle_id, workshop_id on public.service_reminders
  for each row execute function public.set_service_reminder_workshop_id();
