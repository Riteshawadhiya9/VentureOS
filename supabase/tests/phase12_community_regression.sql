-- Phase 12 regression: run as postgres on VentureOS-Testing only after the
-- two approved Phase 12 migrations. All fixtures and mutations roll back.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '240s';

create temp table p12_results(category text, test text, result text, detail text);
create temp table p12_cases(
  ordinal integer generated always as identity, test text, actor uuid,
  execution_role text, command_sql text, post_sql text,
  allowed boolean, expected_errors text[] default '{}'
);
create temp table p12_profiles as select user_id,to_jsonb(p) snapshot from public.profiles p
where user_id in ('1e35f371-57e2-432e-9aaa-c5e363ad6e9f',
                  '80da51ab-1c45-4586-adb3-e99ecaa5bbd2',
                  '9eb7f3fb-f133-4a37-83dd-2382b93741f5');

do $preflight$
begin
  if current_user <> 'postgres' then raise exception 'Run as SQL Editor postgres'; end if;
  if nullif(current_setting('app.settings.project_ref',true),'') is not null
     and current_setting('app.settings.project_ref',true) <> 'pfqiqtftlzzotprljjin' then
    raise exception 'Wrong project reference';
  end if;
  if (select count(*) from p12_profiles) <> 3
     or not exists(select 1 from public.profiles where user_id='1e35f371-57e2-432e-9aaa-c5e363ad6e9f' and role='admin')
     or not exists(select 1 from public.profiles where user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and role='mentor' and onboarding_status='complete')
     or not exists(select 1 from public.profiles where user_id='9eb7f3fb-f133-4a37-83dd-2382b93741f5' and role='talent' and onboarding_status='complete') then
    raise exception 'Pinned Testing profile baseline changed';
  end if;
  if exists(select 1 from public.startups where id::text like 'c0120000-%')
     or exists(select 1 from public.jobs where id::text like 'c0120000-%')
     or exists(select 1 from public.posts where id::text like 'c0120000-%')
     or exists(select 1 from public.comments where id::text like 'c0120000-%')
     or exists(select 1 from public.reports where id::text like 'c0120000-%')
     or exists(select 1 from public.likes where post_id::text like 'c0120000-%')
     or exists(select 1 from public.audit_logs where target_id::text like 'c0120000-%')
     or exists(select 1 from public.notifications where entity_id::text like 'c0120000-%') then
    raise exception 'Phase 12 fixture namespace occupied';
  end if;
  if not exists(select 1 from pg_proc p
       where p.oid='public.admin_resolve_case(text,uuid,text,text)'::regprocedure
         and p.prosecdef and pg_get_userbyid(p.proowner) in ('postgres','supabase_admin'))
     or not has_function_privilege('authenticated','public.admin_resolve_case(text,uuid,text,text)','EXECUTE')
     or has_function_privilege('anon','public.admin_resolve_case(text,uuid,text,text)','EXECUTE')
     or not exists(select 1 from pg_proc p
       where p.oid='private.community_lock_published_post()'::regprocedure
         and p.prosecdef and pg_get_userbyid(p.proowner) in ('postgres','supabase_admin'))
     or (select count(*) from pg_trigger t where t.tgenabled <> 'D' and
           ((t.tgrelid='public.posts'::regclass and t.tgname='guard_immutable' and t.tgfoid='private.guard_immutable_fields()'::regprocedure)
            or (t.tgrelid='public.comments'::regclass and t.tgname='guard_immutable' and t.tgfoid='private.guard_immutable_fields()'::regprocedure)
            or (t.tgrelid='public.verification_requests'::regclass and t.tgname='pause_verification_approvals' and t.tgfoid='private.pause_verification_approvals()'::regprocedure))) <> 3
     or (select count(*) from pg_trigger t where t.tgenabled <> 'D' and t.tgname='community_lock_published_post'
           and t.tgfoid='private.community_lock_published_post()'::regprocedure
           and t.tgrelid in ('public.comments'::regclass,'public.likes'::regclass)) <> 2 then
    raise exception 'Phase 10 moderation/approval pause or Phase 12 parent lock binding changed';
  end if;
end $preflight$;

insert into p12_cases(test,actor,execution_role,command_sql,post_sql,allowed,expected_errors) values
('guest direct post read denied',null,'anon',$sql$select count(*)=1 from public.posts where id='c0120000-0000-4000-8000-000000000001'$sql$,$sql$select count(*)=1 from public.posts where id='c0120000-0000-4000-8000-000000000001'$sql$,false,array['42501']),
('guest direct comment read denied',null,'anon',$sql$select count(*)=1 from public.comments where id='c0120000-0000-4000-8000-000000000011'$sql$,$sql$select count(*)=1 from public.comments where id='c0120000-0000-4000-8000-000000000011'$sql$,false,array['42501']),
('guest direct like read denied',null,'anon',$sql$select count(*)=1 from public.likes where post_id='c0120000-0000-4000-8000-000000000002'$sql$,$sql$select count(*)=1 from public.likes where post_id='c0120000-0000-4000-8000-000000000002'$sql$,false,array['42501']),
('member sees published post','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$select count(*)=1 from public.posts where id='c0120000-0000-4000-8000-000000000001'$sql$,$sql$select status='published' from public.posts where id='c0120000-0000-4000-8000-000000000001'$sql$,true,'{}'),
('unrelated member cannot see removed post','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$select count(*)=0 from public.posts where id='c0120000-0000-4000-8000-000000000003'$sql$,$sql$select status='removed' from public.posts where id='c0120000-0000-4000-8000-000000000003'$sql$,true,'{}'),
('author can see own retained post','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',$sql$select count(*)=1 from public.posts where id='c0120000-0000-4000-8000-000000000003'$sql$,$sql$select status='removed' from public.posts where id='c0120000-0000-4000-8000-000000000003'$sql$,true,'{}'),
('unrelated member cannot read comment under removed post','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$select count(*)=0 from public.comments where id='c0120000-0000-4000-8000-000000000012'$sql$,$sql$select status='published' from public.comments where id='c0120000-0000-4000-8000-000000000012'$sql$,true,'{}'),
('comment author can see own retained comment','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',$sql$select count(*)=1 from public.comments where id='c0120000-0000-4000-8000-000000000012'$sql$,$sql$select post_id='c0120000-0000-4000-8000-000000000003' from public.comments where id='c0120000-0000-4000-8000-000000000012'$sql$,true,'{}'),
('author creates post','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',$sql$with x as (insert into public.posts(author_id,body) values ('80da51ab-1c45-4586-adb3-e99ecaa5bbd2','New community post') returning id) select count(*)=1 from x$sql$,$sql$select exists(select 1 from public.posts where author_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and status='published' and body='New community post')$sql$,true,'{}'),
('forged post author denied','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (insert into public.posts(author_id,body) values ('80da51ab-1c45-4586-adb3-e99ecaa5bbd2','Forged post') returning id) select count(*)=1 from x$sql$,$sql$select not exists(select 1 from public.posts where body='Forged post')$sql$,false,array['42501']),
('other user cannot edit post','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (update public.posts set body='Tampered' where id='c0120000-0000-4000-8000-000000000001' returning id) select count(*)=1 from x$sql$,$sql$select body='Original mentor post' from public.posts where id='c0120000-0000-4000-8000-000000000001'$sql$,false,array['42501']),
('author edits post','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',$sql$with x as (update public.posts set body='Edited mentor post' where id='c0120000-0000-4000-8000-000000000001' returning id) select count(*)=1 from x$sql$,$sql$select body='Edited mentor post' and status='published' from public.posts where id='c0120000-0000-4000-8000-000000000001'$sql$,true,'{}'),
('author soft removes post','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',$sql$with x as (update public.posts set status='removed' where id='c0120000-0000-4000-8000-000000000001' returning id) select count(*)=1 from x$sql$,$sql$select status='removed' and body='Original mentor post' from public.posts where id='c0120000-0000-4000-8000-000000000001'$sql$,true,'{}'),
('author cannot republish removed post','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',$sql$with x as (update public.posts set status='published' where id='c0120000-0000-4000-8000-000000000003' returning id) select count(*)=1 from x$sql$,$sql$select status='removed' from public.posts where id='c0120000-0000-4000-8000-000000000003'$sql$,false,array['42501']),
('author cannot edit removed post','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',$sql$with x as (update public.posts set body='Changed after removal' where id='c0120000-0000-4000-8000-000000000003' returning id) select count(*)=1 from x$sql$,$sql$select status='removed' and body='Retained removed post' from public.posts where id='c0120000-0000-4000-8000-000000000003'$sql$,false,array['42501']),
('post timestamp update privilege denied','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',$sql$with x as (update public.posts set created_at='2000-01-01' where id='c0120000-0000-4000-8000-000000000001' returning id) select count(*)=1 from x$sql$,$sql$select created_at > '2026-01-01' from public.posts where id='c0120000-0000-4000-8000-000000000001'$sql$,false,array['42501']),
('author creates comment','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (insert into public.comments(post_id,author_id,body) values ('c0120000-0000-4000-8000-000000000001','9eb7f3fb-f133-4a37-83dd-2382b93741f5','New comment') returning id) select count(*)=1 from x$sql$,$sql$select exists(select 1 from public.comments where author_id='9eb7f3fb-f133-4a37-83dd-2382b93741f5' and body='New comment' and status='published')$sql$,true,'{}'),
('cannot comment on removed post','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (insert into public.comments(post_id,author_id,body) values ('c0120000-0000-4000-8000-000000000003','9eb7f3fb-f133-4a37-83dd-2382b93741f5','Denied comment') returning id) select count(*)=1 from x$sql$,$sql$select not exists(select 1 from public.comments where body='Denied comment')$sql$,false,array['42501']),
('other user cannot edit comment','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',$sql$with x as (update public.comments set body='Tampered' where id='c0120000-0000-4000-8000-000000000011' returning id) select count(*)=1 from x$sql$,$sql$select body='Original talent comment' from public.comments where id='c0120000-0000-4000-8000-000000000011'$sql$,false,array['42501']),
('comment author edits','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (update public.comments set body='Edited talent comment' where id='c0120000-0000-4000-8000-000000000011' returning id) select count(*)=1 from x$sql$,$sql$select body='Edited talent comment' from public.comments where id='c0120000-0000-4000-8000-000000000011'$sql$,true,'{}'),
('comment author soft removes','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (update public.comments set status='removed' where id='c0120000-0000-4000-8000-000000000011' returning id) select count(*)=1 from x$sql$,$sql$select status='removed' and body='Original talent comment' from public.comments where id='c0120000-0000-4000-8000-000000000011'$sql$,true,'{}'),
('removed comment cannot be republished','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',$sql$with x as (update public.comments set status='published' where id='c0120000-0000-4000-8000-000000000013' returning id) select count(*)=1 from x$sql$,$sql$select status='removed' from public.comments where id='c0120000-0000-4000-8000-000000000013'$sql$,false,array['42501']),
('duplicate like rejected','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',$sql$with x as (insert into public.likes(post_id,user_id) values ('c0120000-0000-4000-8000-000000000002','80da51ab-1c45-4586-adb3-e99ecaa5bbd2') returning post_id) select count(*)=1 from x$sql$,$sql$select count(*)=1 from public.likes where post_id='c0120000-0000-4000-8000-000000000002' and user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2'$sql$,false,array['23505']),
('like on removed post denied','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (insert into public.likes(post_id,user_id) values ('c0120000-0000-4000-8000-000000000003','9eb7f3fb-f133-4a37-83dd-2382b93741f5') returning post_id) select count(*)=1 from x$sql$,$sql$select not exists(select 1 from public.likes where post_id='c0120000-0000-4000-8000-000000000003')$sql$,false,array['42501']),
('other user cannot unlike','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (delete from public.likes where post_id='c0120000-0000-4000-8000-000000000002' returning post_id) select count(*)=1 from x$sql$,$sql$select count(*)=1 from public.likes where post_id='c0120000-0000-4000-8000-000000000002' and user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2'$sql$,false,array['42501']),
('owner unlikes','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',$sql$with x as (delete from public.likes where post_id='c0120000-0000-4000-8000-000000000002' and user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' returning post_id) select count(*)=1 from x$sql$,$sql$select not exists(select 1 from public.likes where post_id='c0120000-0000-4000-8000-000000000002')$sql$,true,'{}'),
('invalid report target denied','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (insert into public.reports(reporter_id,target_type,target_id,reason) values ('9eb7f3fb-f133-4a37-83dd-2382b93741f5','post','c0120000-0000-4000-8000-000000000099','Invalid target') returning id) select count(*)=1 from x$sql$,$sql$select not exists(select 1 from public.reports where reason in ('Invalid target','Forged actor'))$sql$,false,array['42501']),
('forged report actor denied','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (insert into public.reports(reporter_id,target_type,target_id,reason) values ('80da51ab-1c45-4586-adb3-e99ecaa5bbd2','post','c0120000-0000-4000-8000-000000000001','Forged actor') returning id) select count(*)=1 from x$sql$,$sql$select not exists(select 1 from public.reports where reason in ('Invalid target','Forged actor'))$sql$,false,array['42501']),
('forged report resolution denied','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (insert into public.reports(reporter_id,target_type,target_id,reason,resolution) values ('9eb7f3fb-f133-4a37-83dd-2382b93741f5','post','c0120000-0000-4000-8000-000000000001','Fake resolution','Approved') returning id) select count(*)=1 from x$sql$,$sql$select count(*)=1 from public.reports where id='c0120000-0000-4000-8000-000000000021'$sql$,false,array['42501']),
('valid member report accepted','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (insert into public.reports(reporter_id,target_type,target_id,reason) values ('9eb7f3fb-f133-4a37-83dd-2382b93741f5','comment','c0120000-0000-4000-8000-000000000011','Community report') returning id) select count(*)=1 from x$sql$,$sql$select exists(select 1 from public.reports where reason='Community report' and status='open' and moderator_id is null and resolution is null)$sql$,true,'{}'),
('admin resolves reported post with one audit and notification','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','authenticated',$sql$with x as (select public.admin_resolve_case('report','c0120000-0000-4000-8000-000000000021','resolve','Phase 12 moderation') as result) select count(*)=1 from x$sql$,$sql$select exists(select 1 from public.posts where id='c0120000-0000-4000-8000-000000000001' and status='removed') and exists(select 1 from public.reports where id='c0120000-0000-4000-8000-000000000021' and status='resolved' and moderator_id='1e35f371-57e2-432e-9aaa-c5e363ad6e9f' and resolution='Phase 12 moderation') and (select count(*) from public.audit_logs where target_id='c0120000-0000-4000-8000-000000000021' and action='report_resolve' and actor_id='1e35f371-57e2-432e-9aaa-c5e363ad6e9f' and metadata->>'decision'='resolve')=1 and (select count(*) from public.notifications where entity_id='c0120000-0000-4000-8000-000000000021' and recipient_id='9eb7f3fb-f133-4a37-83dd-2382b93741f5' and payload->>'decision'='resolve')=1$sql$,true,'{}'),
('admin dismisses report without hiding comment','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','authenticated',$sql$with x as (select public.admin_resolve_case('report','c0120000-0000-4000-8000-000000000022','dismiss','Phase 12 dismiss') as result) select count(*)=1 from x$sql$,$sql$select exists(select 1 from public.comments where id='c0120000-0000-4000-8000-000000000011' and status='published') and exists(select 1 from public.reports where id='c0120000-0000-4000-8000-000000000022' and status='dismissed' and resolution='Phase 12 dismiss') and (select count(*) from public.audit_logs where target_id='c0120000-0000-4000-8000-000000000022' and action='report_dismiss' and actor_id='1e35f371-57e2-432e-9aaa-c5e363ad6e9f' and metadata->>'decision'='dismiss')=1 and (select count(*) from public.notifications where entity_id='c0120000-0000-4000-8000-000000000022' and recipient_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and payload->>'decision'='dismiss')=1$sql$,true,'{}'),
('guest post insert denied',null,'anon',$sql$with x as (insert into public.posts(author_id,body) values ('9eb7f3fb-f133-4a37-83dd-2382b93741f5','Anon forged post') returning id) select count(*)=1 from x$sql$,$sql$select not exists(select 1 from public.posts where body='Anon forged post')$sql$,false,array['42501']),
('guest comment insert denied',null,'anon',$sql$with x as (insert into public.comments(post_id,author_id,body) values ('c0120000-0000-4000-8000-000000000001','9eb7f3fb-f133-4a37-83dd-2382b93741f5','Anon forged comment') returning id) select count(*)=1 from x$sql$,$sql$select not exists(select 1 from public.comments where body='Anon forged comment')$sql$,false,array['42501']),
('guest like insert denied',null,'anon',$sql$with x as (insert into public.likes(post_id,user_id) values ('c0120000-0000-4000-8000-000000000001','9eb7f3fb-f133-4a37-83dd-2382b93741f5') returning post_id) select count(*)=1 from x$sql$,$sql$select not exists(select 1 from public.likes where post_id='c0120000-0000-4000-8000-000000000001' and user_id='9eb7f3fb-f133-4a37-83dd-2382b93741f5')$sql$,false,array['42501']),
('guest report insert denied',null,'anon',$sql$with x as (insert into public.reports(reporter_id,target_type,target_id,reason) values ('9eb7f3fb-f133-4a37-83dd-2382b93741f5','post','c0120000-0000-4000-8000-000000000001','Anon forged report') returning id) select count(*)=1 from x$sql$,$sql$select not exists(select 1 from public.reports where reason='Anon forged report')$sql$,false,array['42501']),
('post physical delete denied','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',$sql$with x as (delete from public.posts where id='c0120000-0000-4000-8000-000000000001' returning id) select count(*)=1 from x$sql$,$sql$select exists(select 1 from public.posts where id='c0120000-0000-4000-8000-000000000001' and status='published')$sql$,false,array['42501']),
('comment physical delete denied','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (delete from public.comments where id='c0120000-0000-4000-8000-000000000011' returning id) select count(*)=1 from x$sql$,$sql$select exists(select 1 from public.comments where id='c0120000-0000-4000-8000-000000000011' and status='published')$sql$,false,array['42501']),
('report physical delete denied','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (delete from public.reports where id='c0120000-0000-4000-8000-000000000021' returning id) select count(*)=1 from x$sql$,$sql$select exists(select 1 from public.reports where id='c0120000-0000-4000-8000-000000000021' and status='open')$sql$,false,array['42501']),
('member creates like','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (insert into public.likes(post_id,user_id) values ('c0120000-0000-4000-8000-000000000001','9eb7f3fb-f133-4a37-83dd-2382b93741f5') returning post_id) select count(*)=1 from x$sql$,$sql$select count(*)=1 from public.likes where post_id='c0120000-0000-4000-8000-000000000001' and user_id='9eb7f3fb-f133-4a37-83dd-2382b93741f5'$sql$,true,'{}'),
('forged like owner denied','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (insert into public.likes(post_id,user_id) values ('c0120000-0000-4000-8000-000000000001','80da51ab-1c45-4586-adb3-e99ecaa5bbd2') returning post_id) select count(*)=1 from x$sql$,$sql$select not exists(select 1 from public.likes where post_id='c0120000-0000-4000-8000-000000000001' and user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2')$sql$,false,array['42501']),
('forged comment author denied','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (insert into public.comments(post_id,author_id,body) values ('c0120000-0000-4000-8000-000000000001','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','Forged comment author') returning id) select count(*)=1 from x$sql$,$sql$select not exists(select 1 from public.comments where body='Forged comment author')$sql$,false,array['42501']),
('removed comment cannot be edited','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',$sql$with x as (update public.comments set body='Tampered removed comment' where id='c0120000-0000-4000-8000-000000000013' returning id) select count(*)=1 from x$sql$,$sql$select status='removed' and body='Removed comment' from public.comments where id='c0120000-0000-4000-8000-000000000013'$sql$,false,array['42501']),
('admin reads removed post','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','authenticated',$sql$select status='removed' and body='Retained removed post' from public.posts where id='c0120000-0000-4000-8000-000000000003'$sql$,$sql$select status='removed' from public.posts where id='c0120000-0000-4000-8000-000000000003'$sql$,true,'{}'),
('admin reads removed comment','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','authenticated',$sql$select status='removed' and body='Removed comment' from public.comments where id='c0120000-0000-4000-8000-000000000013'$sql$,$sql$select status='removed' from public.comments where id='c0120000-0000-4000-8000-000000000013'$sql$,true,'{}'),
('valid startup report accepted','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (insert into public.reports(reporter_id,target_type,target_id,reason) values ('9eb7f3fb-f133-4a37-83dd-2382b93741f5','startup','c0120000-0000-4000-8000-000000000041','Valid startup report') returning id) select count(*)=1 from x$sql$,$sql$select count(*)=1 from public.reports where reporter_id='9eb7f3fb-f133-4a37-83dd-2382b93741f5' and target_type='startup' and target_id='c0120000-0000-4000-8000-000000000041' and reason='Valid startup report' and status='open'$sql$,true,'{}'),
('valid job report accepted','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (insert into public.reports(reporter_id,target_type,target_id,reason) values ('9eb7f3fb-f133-4a37-83dd-2382b93741f5','job','c0120000-0000-4000-8000-000000000042','Valid job report') returning id) select count(*)=1 from x$sql$,$sql$select count(*)=1 from public.reports where reporter_id='9eb7f3fb-f133-4a37-83dd-2382b93741f5' and target_type='job' and target_id='c0120000-0000-4000-8000-000000000042' and reason='Valid job report' and status='open'$sql$,true,'{}'),
('missing job report denied','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (insert into public.reports(reporter_id,target_type,target_id,reason) values ('9eb7f3fb-f133-4a37-83dd-2382b93741f5','job','c0120000-0000-4000-8000-000000000099','missing job report denied') returning id) select count(*)=1 from x$sql$,$sql$select not exists(select 1 from public.reports where reason='missing job report denied')$sql$,false,array['42501']),
('unpublished startup report denied','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (insert into public.reports(reporter_id,target_type,target_id,reason) values ('9eb7f3fb-f133-4a37-83dd-2382b93741f5','startup','c0120000-0000-4000-8000-000000000043','unpublished startup report denied') returning id) select count(*)=1 from x$sql$,$sql$select not exists(select 1 from public.reports where reason='unpublished startup report denied')$sql$,false,array['42501']),
('unpublished job report denied','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (insert into public.reports(reporter_id,target_type,target_id,reason) values ('9eb7f3fb-f133-4a37-83dd-2382b93741f5','job','c0120000-0000-4000-8000-000000000044','unpublished job report denied') returning id) select count(*)=1 from x$sql$,$sql$select not exists(select 1 from public.reports where reason='unpublished job report denied')$sql$,false,array['42501']),
('comment under removed post report denied','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',$sql$with x as (insert into public.reports(reporter_id,target_type,target_id,reason) values ('9eb7f3fb-f133-4a37-83dd-2382b93741f5','comment','c0120000-0000-4000-8000-000000000012','comment under removed post report denied') returning id) select count(*)=1 from x$sql$,$sql$select not exists(select 1 from public.reports where reason='comment under removed post report denied')$sql$,false,array['42501']),
('admin resolves reported comment with one audit and notification','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','authenticated',$sql$with x as (select public.admin_resolve_case('report','c0120000-0000-4000-8000-000000000023','resolve','Phase 12 comment moderation') as result) select count(*)=1 from x$sql$,$sql$select exists(select 1 from public.comments where id='c0120000-0000-4000-8000-000000000011' and status='removed') and exists(select 1 from public.reports where id='c0120000-0000-4000-8000-000000000023' and status='resolved' and moderator_id='1e35f371-57e2-432e-9aaa-c5e363ad6e9f' and resolution='Phase 12 comment moderation') and (select count(*) from public.audit_logs where target_id='c0120000-0000-4000-8000-000000000023' and action='report_resolve' and actor_id='1e35f371-57e2-432e-9aaa-c5e363ad6e9f' and metadata->>'target_type'='comment')=1 and (select count(*) from public.notifications where entity_id='c0120000-0000-4000-8000-000000000023' and recipient_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and payload->>'decision'='resolve')=1$sql$,true,'{}');

do $run$
declare c record; captured jsonb := '[]'; ok boolean; post_ok boolean; err text; passed boolean;
begin
  begin

    -- Synthetic MFA factors and operator mapping exist only inside the rolled-back fixture.
    if to_regclass('private.admin_mfa_factors') is not null then
      declare f uuid; sid uuid := gen_random_uuid(); begin
        select id into f from auth.mfa_factors where user_id='1e35f371-57e2-432e-9aaa-c5e363ad6e9f'
          and factor_type::text='totp' and status::text='verified' limit 1;
        if f is null then
          f := gen_random_uuid();
          insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at)
          values(f,'1e35f371-57e2-432e-9aaa-c5e363ad6e9f','totp','verified',now(),now());
        end if;
        insert into private.admin_mfa_factors(user_id,factor_id)
          values('1e35f371-57e2-432e-9aaa-c5e363ad6e9f',f)
          on conflict(user_id) do update set factor_id=excluded.factor_id;
        insert into auth.sessions(id,user_id,factor_id,aal,created_at,updated_at)
          values(sid,'1e35f371-57e2-432e-9aaa-c5e363ad6e9f',f,'aal2',now(),now());
        perform set_config('phase15.test_session',sid::text,true);
      end;
    end if;

    perform set_config('request.jwt.claim.sub','',true);
    perform set_config('request.jwt.claim.role','',true);
    perform set_config('request.jwt.claims','{}',true);
    update public.profiles set role='founder' where user_id='9eb7f3fb-f133-4a37-83dd-2382b93741f5';
    insert into public.startups(id,owner_id,slug,name,status) values
      ('c0120000-0000-4000-8000-000000000041','9eb7f3fb-f133-4a37-83dd-2382b93741f5','phase12-published-startup','Phase 12 published startup','published'),
      ('c0120000-0000-4000-8000-000000000043','9eb7f3fb-f133-4a37-83dd-2382b93741f5','phase12-draft-startup','Phase 12 draft startup','draft');
    insert into public.jobs(id,startup_id,creator_id,title,description,status) values
      ('c0120000-0000-4000-8000-000000000042','c0120000-0000-4000-8000-000000000041','9eb7f3fb-f133-4a37-83dd-2382b93741f5','Phase 12 published job','Synthetic published job for the Phase 12 report target regression.','published'),
      ('c0120000-0000-4000-8000-000000000044','c0120000-0000-4000-8000-000000000041','9eb7f3fb-f133-4a37-83dd-2382b93741f5','Phase 12 draft job','Synthetic unpublished job for the Phase 12 report target regression.','draft');
    insert into public.posts(id,author_id,body,status) values
      ('c0120000-0000-4000-8000-000000000001','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','Original mentor post','published'),
      ('c0120000-0000-4000-8000-000000000002','9eb7f3fb-f133-4a37-83dd-2382b93741f5','Original talent post','published'),
      ('c0120000-0000-4000-8000-000000000003','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','Retained removed post','published');
    insert into public.comments(id,post_id,author_id,body,status) values
      ('c0120000-0000-4000-8000-000000000011','c0120000-0000-4000-8000-000000000001','9eb7f3fb-f133-4a37-83dd-2382b93741f5','Original talent comment','published'),
      ('c0120000-0000-4000-8000-000000000012','c0120000-0000-4000-8000-000000000003','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','Retained comment','published'),
      ('c0120000-0000-4000-8000-000000000013','c0120000-0000-4000-8000-000000000002','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','Removed comment','removed');
    update public.posts set status='removed' where id='c0120000-0000-4000-8000-000000000003';
    insert into public.likes(post_id,user_id) values ('c0120000-0000-4000-8000-000000000002','80da51ab-1c45-4586-adb3-e99ecaa5bbd2');
    insert into public.reports(id,reporter_id,target_type,target_id,reason) values
      ('c0120000-0000-4000-8000-000000000021','9eb7f3fb-f133-4a37-83dd-2382b93741f5','post','c0120000-0000-4000-8000-000000000001','Reported post'),
      ('c0120000-0000-4000-8000-000000000022','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','comment','c0120000-0000-4000-8000-000000000011','Reported comment'),
      ('c0120000-0000-4000-8000-000000000023','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','comment','c0120000-0000-4000-8000-000000000011','Reported comment for removal');
    for c in select * from p12_cases order by ordinal loop
      ok := null; post_ok := null; err := null; passed := false;
      begin
        perform set_config('request.jwt.claim.sub',coalesce(c.actor::text,''),true);
        perform set_config('request.jwt.claim.role',c.execution_role,true);
        perform set_config('request.jwt.claims',jsonb_build_object('sub',c.actor,'role',c.execution_role,'aal','aal2','session_id',current_setting('phase15.test_session',true))::text,true);
        execute format('set local role %I',c.execution_role);
        if current_user <> c.execution_role or auth.uid() is distinct from c.actor then raise exception 'Authorization context mismatch'; end if;
        begin execute c.command_sql into ok; exception when others then err := sqlstate; end;
        reset role;
        execute c.post_sql into post_ok;
        passed := post_ok is true and (case when c.allowed then err is null and ok is true else (err is not null and err=any(c.expected_errors)) or (err is null and ok is false) end);
        raise exception using errcode='P12T0',message='roll back individual case';
      exception when sqlstate 'P12T0' then null;
        when others then passed := false; err := sqlstate || '|' || sqlerrm;
      end;
      reset role;
      captured := captured || jsonb_build_array(jsonb_build_object('test',c.test,'result',case when passed then 'PASS' else 'FAIL' end,'detail',coalesce(err,'command='||coalesce(ok::text,'null')||'; post='||coalesce(post_ok::text,'null'))));
    end loop;
    raise exception using errcode='P12R0',message='roll back all Phase 12 fixtures';
  exception when sqlstate 'P12R0' then null; end;
  insert into p12_results(category,test,result,detail)
    select 'REGRESSION',x->>'test',x->>'result',x->>'detail' from jsonb_array_elements(captured) x;
  insert into p12_results(category,test,result,detail)
    select 'CLEANUP','Profile snapshot '||b.user_id,case when to_jsonb(p) is not distinct from b.snapshot then 'PASS' else 'FAIL' end,'complete profile row restored'
    from p12_profiles b left join public.profiles p using(user_id);
  insert into p12_results(category,test,result,detail)
    select 'CLEANUP','No Phase 12 fixtures',case when not exists(select 1 from public.startups where id::text like 'c0120000-%')
      and not exists(select 1 from public.jobs where id::text like 'c0120000-%')
      and not exists(select 1 from public.posts where id::text like 'c0120000-%')
      and not exists(select 1 from public.comments where id::text like 'c0120000-%')
      and not exists(select 1 from public.likes where post_id::text like 'c0120000-%')
      and not exists(select 1 from public.reports where id::text like 'c0120000-%')
      and not exists(select 1 from public.audit_logs where target_id::text like 'c0120000-%')
      and not exists(select 1 from public.notifications where entity_id::text like 'c0120000-%') then 'PASS' else 'FAIL' end,'startup, job, post, comment, like, report, audit, notification namespaces empty';
end $run$;

select category,test,result,detail,
  count(*) filter(where category='REGRESSION' and result='PASS') over() regression_pass,
  count(*) filter(where category='REGRESSION' and result='FAIL') over() regression_fail,
  count(*) filter(where category='CLEANUP' and result='PASS') over() cleanup_pass,
  count(*) filter(where category='CLEANUP' and result='FAIL') over() cleanup_fail
from p12_results order by category desc,test;
rollback;
