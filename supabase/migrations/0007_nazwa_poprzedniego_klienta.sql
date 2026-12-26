alter table public.vehicle_client_changes
  add column previous_client_name text;

create function public.save_deleted_client_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.vehicle_client_changes
  set previous_client_name = old.full_name,
      previous_client_id = null
  where workshop_id = old.workshop_id
    and previous_client_id = old.id;

  return old;
end;
$$;

revoke execute on function public.save_deleted_client_name() from public, anon, authenticated;

create trigger clients_save_deleted_name
  before delete on public.clients
  for each row execute function public.save_deleted_client_name();
