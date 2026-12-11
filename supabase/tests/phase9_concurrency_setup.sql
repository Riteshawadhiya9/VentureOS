-- Persistent synthetic identities and slots for multi-connection race tests.
-- Target only VentureOS-Testing; remove with phase9_concurrency_cleanup.sql.
insert into auth.users
  (id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values
  ('90000000-0000-4000-8000-000000000001','authenticated','authenticated','phase9-mentor-one@ventureos.invalid','',now(),'{}','{}',now(),now()),
  ('90000000-0000-4000-8000-000000000002','authenticated','authenticated','phase9-mentor-two@ventureos.invalid','',now(),'{}','{}',now(),now()),
  ('90000000-0000-4000-8000-000000000003','authenticated','authenticated','phase9-talent@ventureos.invalid','',now(),'{}','{}',now(),now()),
  ('90000000-0000-4000-8000-000000000004','authenticated','authenticated','phase9-investor@ventureos.invalid','',now(),'{}','{}',now(),now())
on conflict (id) do nothing;

update public.profiles set
  role = case user_id
    when '90000000-0000-4000-8000-000000000001'::uuid then 'mentor'
    when '90000000-0000-4000-8000-000000000002'::uuid then 'mentor'
    when '90000000-0000-4000-8000-000000000003'::uuid then 'talent'
    else 'investor' end,
  name = 'Phase 9 Synthetic ' || user_id::text,
  bio = case when user_id in ('90000000-0000-4000-8000-000000000001'::uuid,'90000000-0000-4000-8000-000000000002'::uuid) then 'Synthetic climate and industry operator.' else null end,
  location = 'Singapore',
  onboarding_status = 'complete'
where user_id between '90000000-0000-4000-8000-000000000001'::uuid and '90000000-0000-4000-8000-000000000004'::uuid;

insert into public.mentor_profiles(user_id,headline,expertise)
values
  ('90000000-0000-4000-8000-000000000001','Synthetic Product Mentor','{Product,Climate}'),
  ('90000000-0000-4000-8000-000000000002','Synthetic Finance Mentor','{Finance,Climate}')
on conflict (user_id) do update set headline=excluded.headline,expertise=excluded.expertise;

insert into public.mentor_slots(id,mentor_id,starts_at,ends_at,status)
values
  ('90000000-0000-4000-8000-000000000101','90000000-0000-4000-8000-000000000001',now()+interval '60 days',now()+interval '60 days 1 hour','available'),
  ('90000000-0000-4000-8000-000000000102','90000000-0000-4000-8000-000000000001',now()+interval '70 days',now()+interval '70 days 1 hour','available'),
  ('90000000-0000-4000-8000-000000000103','90000000-0000-4000-8000-000000000002',now()+interval '70 days 30 minutes',now()+interval '70 days 90 minutes','available')
on conflict (id) do nothing;
