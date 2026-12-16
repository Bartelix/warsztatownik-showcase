alter table public.repair_parts
  add column comment text;

create function public.create_repair_with_parts(
  p_repair_id uuid,
  p_vehicle_id uuid,
  p_workshop_id uuid,
  p_repair_date date,
  p_description text,
  p_status text,
  p_parts jsonb,
  p_mileage integer default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved_repair_id uuid;
begin
  insert into public.repairs (id, vehicle_id, repair_date, description, mileage, status, created_by)
  select p_repair_id, vehicle.id, p_repair_date, p_description, p_mileage, p_status, (select auth.uid())
  from public.vehicles as vehicle
  where vehicle.id = p_vehicle_id and vehicle.workshop_id = p_workshop_id
  on conflict (id) do nothing
  returning id into saved_repair_id;

  if saved_repair_id is null then
    -- A retry after a lost response must not create another repair or duplicate its parts.
    select id into saved_repair_id
    from public.repairs
    where id = p_repair_id
      and vehicle_id = p_vehicle_id
      and workshop_id = p_workshop_id
      and created_by = (select auth.uid());

    if saved_repair_id is null then
      raise exception 'Vehicle or repair unavailable in the selected workshop';
    end if;

    return saved_repair_id;
  end if;

  insert into public.repair_parts (repair_id, name, catalog_number, supplier, comment)
  select saved_repair_id, part.name, part.catalog_number, part.supplier, part.comment
  from jsonb_to_recordset(p_parts) as part(name text, catalog_number text, supplier text, comment text);

  return saved_repair_id;
end;
$$;

revoke execute on function public.create_repair_with_parts(uuid, uuid, uuid, date, text, text, jsonb, integer) from public, anon;
grant execute on function public.create_repair_with_parts(uuid, uuid, uuid, date, text, text, jsonb, integer) to authenticated;
