-- Removes only Phase 9's synthetic test identities and fixture slots.
delete from public.bookings
where requester_id between '90000000-0000-4000-8000-000000000001'::uuid and '90000000-0000-4000-8000-000000000004'::uuid
   or slot_id between '90000000-0000-4000-8000-000000000101'::uuid and '90000000-0000-4000-8000-000000000103'::uuid;
delete from public.mentor_slots
where id between '90000000-0000-4000-8000-000000000101'::uuid and '90000000-0000-4000-8000-000000000103'::uuid;
delete from auth.users
where id between '90000000-0000-4000-8000-000000000001'::uuid and '90000000-0000-4000-8000-000000000004'::uuid
   and email like 'phase9-%@ventureos.invalid';
