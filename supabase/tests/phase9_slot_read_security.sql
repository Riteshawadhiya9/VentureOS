-- Read-only privilege regression checks for migration 20261211090200.
-- Run against VentureOS-Testing after explicit approval to apply that migration.
begin;
do $$
begin
  if has_table_privilege('anon', 'public.mentor_slots', 'SELECT') then
    raise exception 'anon must not read raw mentor slot rows';
  end if;
  if not has_table_privilege('authenticated', 'public.mentor_slots', 'SELECT') then
    raise exception 'authenticated users need the RLS-filtered slot relation for booking history';
  end if;
  if has_function_privilege('anon', 'app_private.can_read_mentor_slot(uuid)', 'EXECUTE') then
    raise exception 'anon must not call the internal row-check helper';
  end if;
  if not has_function_privilege('authenticated', 'app_private.can_read_mentor_slot(uuid)', 'EXECUTE') then
    raise exception 'authenticated users need helper execution through the RLS policy';
  end if;
  if not has_function_privilege('anon', 'public.get_open_mentor_slots(uuid,integer)', 'EXECUTE') then
    raise exception 'anon should retain the bounded public discovery RPC';
  end if;
end
$$;
rollback;
