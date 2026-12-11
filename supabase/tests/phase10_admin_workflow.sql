-- Rollback-only functional test; requires two test mentors and one test talent profile.
begin;
create temp table phase10_fixture as
select gen_random_uuid() as verify_startup, gen_random_uuid() as approve_request, gen_random_uuid() as reject_mentor_request,
       gen_random_uuid() as job_id, gen_random_uuid() as startup_report,
       gen_random_uuid() as report_post, gen_random_uuid() as report_comment,
       gen_random_uuid() as post_id, gen_random_uuid() as comment_id,
       gen_random_uuid() as resolved_report, gen_random_uuid() as dismissed_report,
       (select user_id from public.profiles where role='mentor' order by created_at asc limit 1) as admin_id,
       (select user_id from public.profiles where role='mentor' order by created_at desc offset 1 limit 1) as mentor_target,
       (select user_id from public.profiles where role='talent' order by created_at asc limit 1) as reporter_id;
do $$ begin
  if exists(select 1 from phase10_fixture where admin_id is null or mentor_target is null or reporter_id is null) then raise exception 'Synthetic test profiles are missing'; end if;
end $$;
update public.profiles set role='admin' where user_id=(select admin_id from phase10_fixture);
insert into public.startups(id,owner_id,slug,name,status) select verify_startup,admin_id,'phase10-test-'||replace(verify_startup::text,'-',''),'Phase 10 verification test','published' from phase10_fixture;
insert into public.jobs(id,startup_id,creator_id,title,description,status) select job_id,verify_startup,admin_id,'Phase 10 moderation test job','Synthetic job listing used to verify visibility after startup moderation.','published' from phase10_fixture;
insert into public.verification_requests(id,requester_id,target_type,target_id,status) select approve_request,reporter_id,'startup',verify_startup,'pending' from phase10_fixture;
insert into public.verification_requests(id,requester_id,target_type,target_id,status) select reject_mentor_request,reporter_id,'mentor',mentor_target,'pending' from phase10_fixture;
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
  perform public.admin_resolve_case('verification',f.approve_request,'approve','Synthetic approval test reason');
  perform public.admin_resolve_case('verification',f.reject_mentor_request,'reject','Synthetic rejection test reason');
  perform public.admin_resolve_case('report',f.resolved_report,'resolve','Synthetic moderation resolution test reason');
  perform public.admin_resolve_case('report',f.dismissed_report,'dismiss','Synthetic report dismissal test reason');
  perform public.admin_resolve_case('report',f.startup_report,'resolve','Synthetic startup moderation test reason');
  if not exists(select 1 from public.startups where id=f.verify_startup and verified_at is not null) then raise exception 'Startup verification approval failed'; end if;
  if not exists(select 1 from public.verification_requests where id=f.reject_mentor_request and status='rejected' and decided_by=f.admin_id) then raise exception 'Mentor verification rejection failed'; end if;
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
  if (select count(*) from public.audit_logs where target_id in (f.approve_request,f.reject_mentor_request,f.resolved_report,f.dismissed_report,f.startup_report)) <> 5 then raise exception 'Audit entries missing'; end if;
  if (select count(*) from public.notifications where recipient_id=f.reporter_id and entity_id in (f.approve_request,f.reject_mentor_request,f.resolved_report,f.dismissed_report,f.startup_report)) <> 5 then raise exception 'Affected user notifications missing'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub',(select reporter_id::text from phase10_fixture),true);
do $$ declare f record; begin
  select * into f from phase10_fixture;
  if exists(select 1 from public.audit_logs where target_id in (f.approve_request,f.reject_mentor_request,f.resolved_report,f.dismissed_report,f.startup_report)) then raise exception 'Ordinary user can read admin audit records'; end if;
end $$;
rollback;
