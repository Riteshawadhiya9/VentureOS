-- LOCAL ONLY. Never run on a hosted Supabase project.
-- Use a fresh isolated database named ventureos_demo_local with the full schema.
-- In the same local psql session: SET ventureos.local_demo_seed = 'on';
begin;
do $guard$ begin
  if current_database() <> 'ventureos_demo_local' or current_user <> 'postgres'
     or current_setting('ventureos.local_demo_seed', true) is distinct from 'on'
     or (inet_server_addr() is not null and not
       (inet_server_addr() <<= '127.0.0.0/8'::inet or inet_server_addr() = '::1'::inet))
     or exists (select 1 from auth.users) then
    raise exception 'Seed requires an empty, explicitly opted-in local ventureos_demo_local database';
  end if;
end $guard$;

-- Fictional, non-login identities. No passwords, factors or admin accounts.
insert into auth.users(id,email,email_confirmed_at) values
 ('d2000000-0000-0000-0000-000000000001','founder@ventureos.example',now()),
 ('d2000000-0000-0000-0000-000000000002','investor@ventureos.example',now()),
 ('d2000000-0000-0000-0000-000000000003','mentor@ventureos.example',now()),
 ('d2000000-0000-0000-0000-000000000004','talent@ventureos.example',now()),
 ('d2000000-0000-0000-0000-000000000005','founder-two@ventureos.example',now());
update public.profiles set
 role = case right(user_id::text, 1) when '1' then 'founder' when '2' then 'investor'
   when '3' then 'mentor' when '4' then 'talent' else 'founder' end,
 name = case right(user_id::text, 1) when '1' then 'Asha Vale' when '2' then 'Dev Arden'
   when '3' then 'Mira Rowan' when '4' then 'Nila Brook' else 'Kabir Fern' end,
 bio = case right(user_id::text, 1)
   when '1' then 'Building water monitoring tools for small farms.'
   when '2' then 'Explores early-stage climate and infrastructure ventures.'
   when '3' then 'Mentors first-time founders on product discovery.'
   when '4' then 'Frontend engineer interested in accessible interfaces.'
   else 'Building tools for local supply chains.' end,
 location = 'Pune, India', onboarding_status = 'complete'
where user_id::text like 'd2000000-0000-0000-0000-00000000000%';
insert into public.investor_profiles(user_id,thesis,stages,sectors,geography)
 values ('d2000000-0000-0000-0000-000000000002','Early-stage climate infrastructure.',
 array['Seed'],array['Climate'],array['India']);
insert into public.mentor_profiles(user_id,headline,expertise)
 values ('d2000000-0000-0000-0000-000000000003','Product discovery mentor',array['Product','Strategy']);
insert into public.talent_profiles(user_id,skills,experience_years)
 values ('d2000000-0000-0000-0000-000000000004',array['TypeScript','Accessibility'],2);
insert into public.startups(id,owner_id,slug,name,description,industry,stage,location,status) values
 ('d2100000-0000-0000-0000-000000000001','d2000000-0000-0000-0000-000000000001',
  'demo-rill-sensors','Rill Sensors','Low-cost water monitoring tools for small farms.','Climate','Seed','Pune','published'),
 ('d2100000-0000-0000-0000-000000000002','d2000000-0000-0000-0000-000000000005',
  'demo-orchard-route','Orchard Route','Planning tools for local produce supply chains.','Logistics','Pre-seed','Nashik','published');
insert into public.jobs(id,startup_id,creator_id,title,description,skills,employment_type,location,status) values
 ('d2200000-0000-0000-0000-000000000001','d2100000-0000-0000-0000-000000000001',
  'd2000000-0000-0000-0000-000000000001','Frontend Engineering Intern',
  'Build accessible dashboards for fictional water monitoring devices.',array['TypeScript','React'],'internship','Pune','published');
insert into public.funding_opportunities(id,title,source_url,eligibility,status,source_version)
 values ('d2300000-0000-0000-0000-000000000001','Demo Climate Seed Challenge',
 'https://funding.ventureos.example/climate-seed','Fictional early-stage climate teams.','published','fictional-demo');
insert into public.posts(id,author_id,body,status) values
 ('d2400000-0000-0000-0000-000000000001','d2000000-0000-0000-0000-000000000001',
  'What methods help small teams validate a climate hardware prototype?','published'),
 ('d2400000-0000-0000-0000-000000000002','d2000000-0000-0000-0000-000000000003',
  'A useful discovery interview starts with a recent concrete experience.','published');
commit;
