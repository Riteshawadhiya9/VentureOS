-- D2 local/isolated PostgreSQL regression. All fixtures and changes roll back.
begin;
create temporary table d2_ids(label text primary key, id uuid not null default gen_random_uuid());
create temporary table d2_results(label text primary key, passed boolean not null);
grant select on d2_ids to anon, authenticated;
grant insert on d2_results to anon, authenticated;
insert into d2_ids(label) values ('founder'),('investor'),('mentor'),('talent'),('pending'),('pending_mentor'),('pending_investor'),('admin'),('factor'),('session'),('startup'),('job'),('resume');
insert into auth.users(id,email,email_confirmed_at)
select id,id::text||'@d2-regression.example',now() from d2_ids
where label in ('founder','investor','mentor','talent','pending','pending_mentor','pending_investor','admin');
update public.profiles p set
 role=case i.label when 'pending' then 'talent' when 'pending_mentor' then 'mentor'
   when 'pending_investor' then 'investor' else i.label end,
 name='D2 '||i.label, bio='Synthetic profile', location='Fictional city',
 onboarding_status=case when i.label like 'pending%' then 'pending' else 'complete' end
from d2_ids i where p.user_id=i.id and i.label in ('founder','investor','mentor','talent','pending','pending_mentor','pending_investor','admin');
insert into public.investor_profiles(user_id,thesis) select id,'Synthetic thesis' from d2_ids where label='investor';
insert into public.mentor_profiles(user_id,headline) select id,'Synthetic mentor' from d2_ids where label='mentor';
insert into public.mentor_profiles(user_id,headline) select id,'Pending mentor' from d2_ids where label='pending_mentor';
insert into public.investor_profiles(user_id,thesis) select id,'Pending investor' from d2_ids where label='pending_investor';
insert into public.talent_profiles(user_id) select id from d2_ids where label='talent';
insert into public.startups(id,owner_id,slug,name,status)
select s.id,f.id,'d2-'||s.id::text,'D2 startup','published' from d2_ids s,d2_ids f where s.label='startup' and f.label='founder';
insert into public.jobs(id,startup_id,creator_id,title,description,employment_type,status)
select j.id,s.id,f.id,'D2 engineer','Synthetic job description for local security testing.','internship','published'
from d2_ids j,d2_ids s,d2_ids f where j.label='job' and s.label='startup' and f.label='founder';
insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at)
select f.id,a.id,'totp','verified',now(),now() from d2_ids f,d2_ids a where f.label='factor' and a.label='admin';
insert into auth.sessions(id,user_id,factor_id,aal)
select s.id,a.id,f.id,'aal2' from d2_ids s,d2_ids a,d2_ids f
where s.label='session' and a.label='admin' and f.label='factor';
insert into private.admin_mfa_factors(user_id,factor_id)
select a.id,f.id from d2_ids a,d2_ids f where a.label='admin' and f.label='factor';

set local role authenticated;
select set_config('request.jwt.claim.sub',(select id::text from d2_ids where label='founder'),true);
insert into public.connections(requester_id,recipient_id,status)
select f.id,t.id,'pending' from d2_ids f,d2_ids t where f.label='founder' and t.label='talent';
insert into d2_results values ('member can request connection using public identity',exists(
  select 1 from public.connections where requester_id=(select id from d2_ids where label='founder')
    and recipient_id=(select id from d2_ids where label='talent') and status='pending'));
reset role;

set local role anon;
select set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claims','{}',true);
insert into d2_results values
 ('anon sees only listed full profiles',(select count(*)=2 from public.profiles where user_id in (select id from d2_ids where label in ('founder','investor','mentor','talent','pending','admin')))),
 ('anon sees founder summary without full profile',exists(select 1 from public.profile_summaries where user_id=(select id from d2_ids where label='founder'))
   and not exists(select 1 from public.profiles where user_id=(select id from d2_ids where label='founder'))),
 ('anon sees talent summary',exists(select 1 from public.profile_summaries where user_id=(select id from d2_ids where label='talent'))),
 ('anon cannot read full talent profile',not exists(select 1 from public.profiles where user_id=(select id from d2_ids where label='talent'))),
 ('summary excludes private columns',not exists(select 1 from information_schema.columns where table_schema='public' and table_name='profile_summaries' and column_name in ('bio','location','created_at','updated_at'))),
 ('summary excludes pending and Admin',not exists(select 1 from public.profile_summaries where user_id in (select id from d2_ids where label in ('pending','admin')))),
 ('anon cannot read pending or admin',not exists(select 1 from public.profiles where user_id in (select id from d2_ids where label in ('pending','admin')))),
 ('anon cannot select profile timestamps',not has_column_privilege(current_user,'public.profiles','created_at','SELECT') and not has_column_privilege(current_user,'public.profiles','updated_at','SELECT')),
 ('anon cannot select whole profile',not has_table_privilege(current_user,'public.profiles','SELECT')),
 ('anon sees published startup',exists(select 1 from public.startups where id=(select id from d2_ids where label='startup'))),
 ('anon sees published job',exists(select 1 from public.jobs where id=(select id from d2_ids where label='job'))),
 ('anon sees investor details',exists(select 1 from public.investor_profiles where user_id=(select id from d2_ids where label='investor'))),
 ('anon sees mentor details',exists(select 1 from public.mentor_profiles where user_id=(select id from d2_ids where label='mentor'))),
 ('anon cannot read pending mentor details',not exists(select 1 from public.mentor_profiles where user_id=(select id from d2_ids where label='pending_mentor'))),
 ('anon cannot read pending investor details',not exists(select 1 from public.investor_profiles where user_id=(select id from d2_ids where label='pending_investor'))),
 ('anon cannot see talent details',not has_table_privilege(current_user,'public.talent_profiles','SELECT'));
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub',(select id::text from d2_ids where label='founder'),true);
insert into d2_results values ('pending connection cannot read talent profile',not exists(
  select 1 from public.profiles where user_id=(select id from d2_ids where label='talent')));
reset role;
select set_config('request.jwt.claim.sub',(select id::text from d2_ids where label='talent'),true);
update public.connections set status='accepted' where requester_id=(select id from d2_ids where label='founder')
  and recipient_id=(select id from d2_ids where label='talent');
set local role authenticated;
select set_config('request.jwt.claim.sub',(select id::text from d2_ids where label='founder'),true);
insert into d2_results values ('accepted connection cannot read private profile',not exists(
  select 1 from public.profiles where user_id=(select id from d2_ids where label='talent')));
reset role;

-- An application explicitly shares the applicant profile with the job owner.
select set_config('request.jwt.claim.sub',(select id::text from d2_ids where label='talent'),true);
insert into private.phase15_upload_reservations(bucket,object_name,user_id,state)
select 'resumes',id::text||'/d2.pdf',id,'ready' from d2_ids where label='talent';
insert into storage.objects(bucket_id,name,owner_id)
select 'resumes',id::text||'/d2.pdf',null from d2_ids where label='talent';
insert into public.documents(id,owner_id,kind,storage_key,mime_type,size_bytes)
select r.id,t.id,'resume',t.id::text||'/d2.pdf','application/pdf',100
from d2_ids r,d2_ids t where r.label='resume' and t.label='talent';
insert into public.applications(job_id,talent_id,resume_document_id)
select j.id,t.id,r.id from d2_ids j,d2_ids t,d2_ids r
where j.label='job' and t.label='talent' and r.label='resume';
set local role authenticated;
select set_config('request.jwt.claim.sub',(select id::text from d2_ids where label='founder'),true);
insert into d2_results values ('job owner can read applicant profile',exists(
  select 1 from public.profiles where user_id=(select id from d2_ids where label='talent')));
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub',(select id::text from d2_ids where label='pending_mentor'),true);
insert into d2_results values ('pending mentor can read own details',exists(
  select 1 from public.mentor_profiles where user_id=(select id from d2_ids where label='pending_mentor')));
select set_config('request.jwt.claim.sub',(select id::text from d2_ids where label='pending_investor'),true);
insert into d2_results values ('pending investor can read own details',exists(
  select 1 from public.investor_profiles where user_id=(select id from d2_ids where label='pending_investor')));
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub',(select id::text from d2_ids where label='talent'),true),
       set_config('request.jwt.claims','{"aal":"aal1"}',true);
insert into d2_results values
 ('owner can read own profile',exists(select 1 from public.profiles where user_id=(select id from d2_ids where label='talent'))),
 ('owner cannot see pending or admin',not exists(select 1 from public.profiles where user_id in (select id from d2_ids where label in ('pending','admin')))),
 ('outsider cannot read talent details',not exists(select 1 from public.talent_profiles where user_id=(select id from d2_ids where label='investor'))),
 ('ordinary user cannot read timestamps',not has_column_privilege(current_user,'public.profiles','updated_at','SELECT')),
 ('ordinary user is not admin',not public.admin_access_status());
do $test$ declare n integer; blocked boolean := false; begin
  update public.profiles set bio='Updated synthetic bio'
    where user_id=(select id from d2_ids where label='talent');
  get diagnostics n = row_count;
  insert into d2_results values ('owner can edit own profile',n=1);
  update public.profiles set bio='Unauthorized change'
    where user_id=(select id from d2_ids where label='investor');
  get diagnostics n = row_count;
  insert into d2_results values ('cross-account profile edit denied',n=0);
  begin
    update public.profiles set role='admin'
      where user_id=(select id from d2_ids where label='talent');
  exception when insufficient_privilege or raise_exception then blocked := true;
  end;
  insert into d2_results values ('owner cannot promote to Admin',blocked);
end $test$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub',(select id::text from d2_ids where label='admin'),true),
       set_config('request.jwt.claims',jsonb_build_object('aal','aal1','session_id',(select id from d2_ids where label='session'))::text,true);
insert into d2_results values
 ('AAL1 admin cannot read pending profile',not exists(select 1 from public.profiles where user_id=(select id from d2_ids where label='pending'))),
 ('AAL1 admin not privileged',not public.admin_access_status());
select set_config('request.jwt.claims',jsonb_build_object('aal','aal2','session_id',(select id from d2_ids where label='session'))::text,true);
insert into d2_results values
 ('approved AAL2 admin can read pending profile',exists(select 1 from public.profiles where user_id=(select id from d2_ids where label='pending'))),
 ('approved AAL2 admin recognized',public.admin_access_status()),
 ('admin still cannot read timestamps',not has_column_privilege(current_user,'public.profiles','created_at','SELECT'));
reset role;
update auth.mfa_factors set status='unverified' where id=(select id from d2_ids where label='factor');
set local role authenticated;
insert into d2_results values
 ('revoked factor removes Admin access',not public.admin_access_status()),
 ('revoked factor cannot read pending profiles',not exists(select 1 from public.profiles where user_id=(select id from d2_ids where label='pending')));
reset role;
select label,passed from d2_results order by label;
select count(*) filter(where passed) as pass_count,count(*) filter(where not passed) as fail_count from d2_results;
rollback;
