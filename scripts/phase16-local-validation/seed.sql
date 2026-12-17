insert into auth.users(id,email,email_confirmed_at) values
('10000000-0000-0000-0000-000000000001','founder@example.invalid',now()),
('10000000-0000-0000-0000-000000000002','investor@example.invalid',now()),
('10000000-0000-0000-0000-000000000003','admin@example.invalid',now()),
('10000000-0000-0000-0000-000000000004','talent@example.invalid',now());
update public.profiles set role=case user_id
when '10000000-0000-0000-0000-000000000001'::uuid then 'founder'
when '10000000-0000-0000-0000-000000000002'::uuid then 'investor'
when '10000000-0000-0000-0000-000000000003'::uuid then 'admin'
else 'talent' end,onboarding_status='complete';
insert into public.startups(id,owner_id,slug,name,status) values ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','synthetic-startup','Synthetic startup','published');
alter table public.documents disable trigger user;
insert into public.documents(id,owner_id,startup_id,kind,storage_key,mime_type,size_bytes,status)
values ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','pitch_deck','synthetic.pdf','application/pdf',100,'active');
alter table public.documents enable trigger user;
