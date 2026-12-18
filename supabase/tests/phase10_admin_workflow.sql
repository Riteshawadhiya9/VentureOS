-- Rollback-only functional test for VentureOS-Testing only. Run as postgres.
-- Requires the four pinned synthetic profiles used by phase10_admin_regression.sql.
-- If execution aborts before the final ROLLBACK, issue ROLLBACK in that session.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '90s';
create temp table phase10_fixture as
select gen_random_uuid() as verify_startup, gen_random_uuid() as approve_request, gen_random_uuid() as reject_mentor_request,
       gen_random_uuid() as job_id, gen_random_uuid() as startup_report,
       gen_random_uuid() as report_post, gen_random_uuid() as report_comment,
       gen_random_uuid() as post_id, gen_random_uuid() as comment_id,
       gen_random_uuid() as resolved_report, gen_random_uuid() as dismissed_report,
       '1e35f371-57e2-432e-9aaa-c5e363ad6e9f'::uuid as admin_id,
       '9eb7f3fb-f133-4a37-83dd-2382b93741f5'::uuid as founder_id,
       '80da51ab-1c45-4586-adb3-e99ecaa5bbd2'::uuid as mentor_target,
       '90000000-0000-4000-8000-000000000003'::uuid as reporter_id;
do $$ begin
  if current_user <> 'postgres' then raise exception 'Run as SQL Editor postgres'; end if;
  if not exists(
    select 1 from phase10_fixture f
    join public.profiles a on a.user_id=f.admin_id and a.role='admin' and a.onboarding_status='complete'
    join public.profiles o on o.user_id=f.founder_id and o.role='talent' and o.onboarding_status='complete'
    join public.profiles m on m.user_id=f.mentor_target and m.role='mentor' and m.onboarding_status='complete'
    join public.profiles r on r.user_id=f.reporter_id and r.role='talent' and r.onboarding_status='complete'
    join public.mentor_profiles mp on mp.user_id=f.mentor_target and mp.verified_at is null
  ) then raise exception 'Pinned synthetic profile roles or mentor target do not match; stop before fixture writes'; end if;
end $$;
-- Simulate a trusted verified Admin session within the rollback only.
do $$
declare factor uuid; session_id uuid := gen_random_uuid();
begin
  select id into factor from auth.mfa_factors
    where user_id=(select admin_id from phase10_fixture)
      and factor_type::text='totp' and status::text='verified' limit 1;
  if factor is null then
    factor := gen_random_uuid();
    insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at)
      values(factor,(select admin_id from phase10_fixture),'totp','verified',now(),now());
  end if;
  insert into private.admin_mfa_factors(user_id,factor_id)
    values((select admin_id from phase10_fixture),factor)
    on conflict(user_id) do update set factor_id=excluded.factor_id;
  insert into auth.sessions(id,user_id,factor_id,aal,created_at,updated_at)
    values(session_id,(select admin_id from phase10_fixture),factor,'aal2',now(),now());
  perform set_config('request.jwt.claims',jsonb_build_object('aal','aal2','session_id',session_id)::text,true);
end $$;
-- Trusted fixture setup temporarily gives the pinned Talent a Founder role.
-- The outer transaction restores the entire original profile on ROLLBACK.
update public.profiles set role='founder' where user_id=(select founder_id from phase10_fixture);
insert into public.startups(id,owner_id,slug,name,status) select verify_startup,founder_id,'phase10-test-'||replace(verify_startup::text,'-',''),'Phase 10 verification test','published' from phase10_fixture;
insert into public.jobs(id,startup_id,creator_id,title,description,status) select job_id,verify_startup,founder_id,'Phase 10 moderation test job','Synthetic job listing used to verify visibility after startup moderation.','published' from phase10_fixture;
insert into public.verification_requests(id,requester_id,target_type,target_id,status) select approve_request,founder_id,'startup',verify_startup,'pending' from phase10_fixture;
insert into public.verification_requests(id,requester_id,target_type,target_id,status) select reject_mentor_request,mentor_target,'mentor',mentor_target,'pending' from phase10_fixture;
insert into public.posts(id,author_id,body,status) select post_id,admin_id,'Phase 10 synthetic moderation record','published' from phase10_fixture;
insert into public.comments(id,post_id,author_id,body,status) select comment_id,post_id,admin_id,'Phase 10 synthetic comment','published' from phase10_fixture;
insert into public.reports(id,reporter_id,target_type,target_id,reason,status) select resolved_report,reporter_id,'post',post_id,'Synthetic report for admin resolution test','open' from phase10_fixture;
insert into public.reports(id,reporter_id,target_type,target_id,reason,status) select dismissed_report,reporter_id,'comment',comment_id,'Synthetic report for admin dismissal test','open' from phase10_fixture;
insert into public.reports(id,reporter_id,target_type,target_id,reason,status) select startup_report,reporter_id,'startup',verify_startup,'Synthetic report for startup moderation test','open' from phase10_fixture;
grant select on phase10_fixture to anon, authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub',(select admin_id::text from phase10_fixture),true);
do $$
declare f record;
begin
  select * into f from phase10_fixture;
  begin
    perform public.admin_resolve_case('verification',f.approve_request,'approve','Synthetic approval pause test');
    raise exception 'Verification approval unexpectedly succeeded';
  exception when sqlstate '42501' then
    if sqlerrm <> 'Verification approvals are paused pending private evidence review' then raise; end if;
  end;
  if not exists(select 1 from public.startups where id=f.verify_startup and owner_id=f.founder_id and verified_at is null and updated_at=created_at) then raise exception 'Blocked approval changed startup verification or update timestamp'; end if;
  if not exists(select 1 from public.verification_requests where id=f.approve_request and requester_id=f.founder_id and target_id=f.verify_startup and status='pending' and decided_by is null and decision_reason is null and updated_at=created_at) then raise exception 'Blocked approval changed verification request'; end if;
  if exists(select 1 from public.audit_logs where target_id=f.approve_request) then raise exception 'Blocked approval wrote an audit record'; end if;
  if exists(select 1 from public.notifications where entity_id=f.approve_request) then raise exception 'Blocked approval wrote a notification'; end if;
  perform public.admin_resolve_case('verification',f.reject_mentor_request,'reject','Synthetic rejection test reason');
  perform public.admin_resolve_case('report',f.resolved_report,'resolve','Synthetic moderation resolution test reason');
  perform public.admin_resolve_case('report',f.dismissed_report,'dismiss','Synthetic report dismissal test reason');
  perform public.admin_resolve_case('report',f.startup_report,'resolve','Synthetic startup moderation test reason');
  if not exists(select 1 from public.verification_requests where id=f.reject_mentor_request and requester_id=f.mentor_target and target_id=f.mentor_target and status='rejected' and decided_by=f.admin_id) then raise exception 'Self-targeted Mentor verification rejection failed'; end if;
  if not exists(select 1 from public.mentor_profiles where user_id=f.mentor_target and verified_at is null) then raise exception 'Rejected mentor was incorrectly marked verified'; end if;
  if not exists(select 1 from public.posts where id=f.post_id and status='removed') then raise exception 'Resolved report did not remove reported post'; end if;
  if not exists(select 1 from public.startups where id=f.verify_startup and status='suspended') then raise exception 'Startup report did not suspend the listing'; end if;
  if not exists(select 1 from public.jobs where id=f.job_id and status='published') then raise exception 'Startup moderation unexpectedly changed job record state'; end if;
  if not exists(select 1 from public.reports where id=f.resolved_report and status='resolved' and moderator_id=f.admin_id) then raise exception 'Report resolution failed'; end if;
  if not exists(select 1 from public.reports where id=f.dismissed_report and status='dismissed' and moderator_id=f.admin_id) then raise exception 'Report dismissal failed'; end if;
  begin
    perform public.admin_resolve_case('report',f.resolved_report,'dismiss','must not repeat');
    raise exception 'Resolved case accepted a second decision';
  exception when sqlstate '55000' then null;
  end;
end $$;
select set_config('request.jwt.claim.sub','',true);
set local role anon;
do $$ declare f record; begin
  select * into f from phase10_fixture;
  if exists(select 1 from public.startups where id=f.verify_startup) then raise exception 'Anonymous user can read suspended startup'; end if;
  if exists(select 1 from public.jobs where id=f.job_id) then raise exception 'Anonymous user can read job attached to suspended startup'; end if;
end $$;
reset role;
do $$ declare f record; begin
  select * into f from phase10_fixture;
  if exists(select 1 from (values(f.reject_mentor_request),(f.resolved_report),(f.dismissed_report),(f.startup_report)) as cases(id)
    where (select count(*) from public.audit_logs a where a.target_id=cases.id) <> 1
       or not exists(select 1 from public.audit_logs a where a.target_id=cases.id and a.actor_id=f.admin_id)) then
    raise exception 'A decision is missing its single admin audit entry';
  end if;
  if exists(select 1 from (values
    (f.reject_mentor_request,f.mentor_target),
    (f.resolved_report,f.reporter_id),(f.dismissed_report,f.reporter_id),(f.startup_report,f.reporter_id)
  ) as cases(id,recipient_id)
    where (select count(*) from public.notifications n where n.entity_id=cases.id) <> 1
       or not exists(select 1 from public.notifications n where n.entity_id=cases.id and n.recipient_id=cases.recipient_id and n.kind='admin_case_update')) then
    raise exception 'A decision is missing its single recipient notification';
  end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub',(select reporter_id::text from phase10_fixture),true);
do $$ declare f record; begin
  select * into f from phase10_fixture;
  if exists(select 1 from public.audit_logs where target_id in (f.approve_request,f.reject_mentor_request,f.resolved_report,f.dismissed_report,f.startup_report)) then raise exception 'Ordinary user can read admin audit records'; end if;
end $$;
rollback;
