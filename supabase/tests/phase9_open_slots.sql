-- Open-slot RPC exposes only bookable public availability, never reservations.
-- Run after phase9_concurrency_setup.sql on VentureOS-Testing.
begin;
set local role anon;

do $test$
declare
  total integer;
  bad integer;
  bounded integer;
begin
  if not has_function_privilege('anon','public.get_open_mentor_slots(uuid,integer)','EXECUTE') then
    raise exception 'Anonymous discovery cannot execute the read-only open-slot RPC';
  end if;
  select count(*) into total from public.get_open_mentor_slots(null,500);
  if total > 200 then raise exception 'Open-slot result limit was not capped'; end if;
  select count(*) into bad
  from public.get_open_mentor_slots(null,200) as open_slots
  where not exists (
       select 1 from public.mentor_profiles mp join public.profiles p on p.user_id=mp.user_id
       where mp.user_id=open_slots.mentor_id and p.role='mentor' and p.onboarding_status='complete'
     );
  if bad <> 0 then raise exception 'The open-slot RPC exposed a reserved slot or incomplete mentor'; end if;
  if exists (select 1 from public.get_open_mentor_slots(null,200) where slot_id in (
      '90000000-0000-4000-8000-000000000101'::uuid,
      '90000000-0000-4000-8000-000000000102'::uuid,
      '90000000-0000-4000-8000-000000000103'::uuid
    )) then raise exception 'The open-slot RPC exposed a controlled reserved test slot'; end if;
  select count(*) into bounded from public.get_open_mentor_slots('90000000-0000-4000-8000-000000000001'::uuid,200);
  if exists (select 1 from public.get_open_mentor_slots('90000000-0000-4000-8000-000000000001'::uuid,200) where mentor_id <> '90000000-0000-4000-8000-000000000001'::uuid) then
    raise exception 'Mentor filter returned another mentor''s slot';
  end if;
end
$test$;

rollback;
