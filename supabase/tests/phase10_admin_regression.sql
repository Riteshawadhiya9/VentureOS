-- Phase 10 regression harness: MANUAL REVIEW / SQL Editor execution only.
-- Target: VentureOS-Testing (pfqiqtftlzzotprljjin). NEVER production.
-- Open that project's SQL Editor, select the postgres role, paste this ENTIRE
-- file and Run once. Review the final result grid. No psql commands or extensions needed.
-- If execution aborts, issue ROLLBACK in the same session before doing anything else.
-- No Auth accounts are created. Only the four explicitly approved synthetic
-- profile IDs below are used. Missing identities or unexpected original roles
-- abort BEFORE fixture writes. Do not substitute real users.
--
-- Every test body and all application fixture mutations run in one PL/pgSQL
-- exception subtransaction. It is intentionally rolled back before results and
-- full-baseline cleanup checks are emitted. The final ROLLBACK removes harness objects.
-- This is simulated authenticated PostgreSQL authorization, NOT browser testing.
-- Tests deliberately report FAIL for vulnerabilities; no policy/trigger is changed.
-- SQL has been reviewed against repository migrations, NOT executed by this agent.

begin;
set local lock_timeout = '5s';
set local statement_timeout = '90s';

create temp table p10_identity(label text primary key, user_id uuid unique, original_role text);
insert into p10_identity values
 ('admin', '1e35f371-57e2-432e-9aaa-c5e363ad6e9f', 'admin'),
 ('mentor', '80da51ab-1c45-4586-adb3-e99ecaa5bbd2', 'mentor'),
 ('investor', '90000000-0000-4000-8000-000000000003', 'talent'),
 ('founder', '9eb7f3fb-f133-4a37-83dd-2382b93741f5', 'talent');

do $preflight$
declare actual_ref text;
begin
 if current_user <> 'postgres' then raise exception 'Run as SQL Editor postgres'; end if;
 -- Supabase does not guarantee a project-ref GUC. If available, fail closed on
 -- mismatch; otherwise the pinned identity check plus manual dashboard URL check
 -- is required. Never infer the project from database name (usually postgres).
 actual_ref := nullif(current_setting('app.settings.project_ref', true), '');
 if actual_ref is not null and actual_ref <> 'pfqiqtftlzzotprljjin' then
   raise exception 'Wrong project: %', actual_ref;
 end if;
 if (select count(*) from p10_identity i join public.profiles p
     on p.user_id=i.user_id and p.role=i.original_role) <> 4 then
   raise exception 'Pinned synthetic profile IDs / original roles do not match; STOP';
 end if;
 if exists(select 1 from public.startups where id::text like 'a0109900-%')
 or exists(select 1 from public.posts where id::text like 'a0109900-%')
 or exists(select 1 from public.comments where id::text like 'a0109900-%')
 or exists(select 1 from public.reports where id::text like 'a0109900-%')
 or exists(select 1 from public.verification_requests where id::text like 'a0109900-%')
 or exists(select 1 from public.audit_logs where target_id::text like 'a0109900-%')
 or exists(select 1 from public.notifications where entity_id::text like 'a0109900-%') then
   raise exception 'Fixture namespace already occupied; STOP without deleting anything';
 end if;
 if exists(select 1 from public.investor_profiles where user_id='9eb7f3fb-f133-4a37-83dd-2382b93741f5')
 or exists(select 1 from public.mentor_profiles where user_id='9eb7f3fb-f133-4a37-83dd-2382b93741f5') then
   raise exception 'INSERT fixture requires pinned synthetic Talent to have no Investor/Mentor row';
 end if;
end $preflight$;

-- Exact original snapshots are outside the fixture subtransaction.
create temp table p10_baseline as
select i.user_id, to_jsonb(p) profile,
 (select to_jsonb(v) from public.investor_profiles v where v.user_id=i.user_id) investor,
 (select to_jsonb(v) from public.mentor_profiles v where v.user_id=i.user_id) mentor
from p10_identity i join public.profiles p using(user_id);
create temp table p10_results(
 category text not null, test text primary key, result text not null, detail text not null
);
create temp table p10_cases(
 ordinal integer generated always as identity,
 test text unique not null, actor uuid not null, setup_sql text,
 pre_sql text not null, command_sql text not null, post_sql text not null,
 allowed boolean not null, expected_errors text[] not null default '{}',
 allow_zero boolean not null default false
);
-- Authenticated statements use literals, not harness tables. The driver remains
-- postgres only for fixture setup and independent postcondition reads. No grants
-- on public tables, private functions, or harness mutation privileges are added.
-- Only this temporary identity table is readable by authenticated test context.
grant select on p10_identity to authenticated;

-- Each row below is one individually reported test. pre_sql/post_sql each return
-- exactly one boolean under the independent SQL operator context.

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'investor approval paused: no timestamp, decision, audit or notification', '1e35f371-57e2-432e-9aaa-c5e363ad6e9f', 'update public.investor_profiles set verified_at=null where user_id=''90000000-0000-4000-8000-000000000003''',
 'select exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at is null) and exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000011'' and status=''pending'' and requester_id=''90000000-0000-4000-8000-000000000003'' and target_id=''90000000-0000-4000-8000-000000000003'' and decided_by is null and decision_reason is null and updated_at=created_at) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000011'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000011'')',
 'select public.admin_resolve_case(''verification'',''a0109900-0000-4000-8000-000000000011'',''approve'',''P10 rollback investor approve'')',
 'select exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at is null)
 and exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000011'' and status=''pending'' and decided_by is null and decision_reason is null and updated_at=created_at)
 and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000011'')
 and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000011'')',
 false, array['42501|Verification approvals are paused pending private evidence review']::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'investor reject: timestamp, decision, actor, audit and notification', '1e35f371-57e2-432e-9aaa-c5e363ad6e9f', 'update public.investor_profiles set verified_at=''2001-01-01T00:00:00Z''::timestamptz where user_id=''90000000-0000-4000-8000-000000000003''',
 'select exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at is not null) and exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000012'' and status=''pending'' and requester_id=''90000000-0000-4000-8000-000000000003'' and target_id=''90000000-0000-4000-8000-000000000003'') and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000012'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000012'')',
 'select public.admin_resolve_case(''verification'',''a0109900-0000-4000-8000-000000000012'',''reject'',''P10 rollback investor reject'')',
 'select exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at is null)
 and exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000012'' and status=''rejected'' and decided_by=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'' and decision_reason=''P10 rollback investor reject'' and updated_at=transaction_timestamp())
 and (select count(*) from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000012'')=1
 and exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000012'' and target_type=''verification'' and action=''verification_reject'' and actor_id=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'' and metadata=jsonb_build_object(''decision'',''reject'',''reason'',''P10 rollback investor reject'',''target_type'',''investor'',''target_id'',''90000000-0000-4000-8000-000000000003''::uuid))
 and (select count(*) from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000012'')=1
 and exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000012'' and recipient_id=''90000000-0000-4000-8000-000000000003'' and kind=''admin_case_update'' and payload=jsonb_build_object(''case_type'',''verification'',''decision'',''reject'') and read_at is null)', true, array[]::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'mentor approval paused: no timestamp, decision, audit or notification', '1e35f371-57e2-432e-9aaa-c5e363ad6e9f', 'update public.mentor_profiles set verified_at=null where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''',
 'select exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at is null) and exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000013'' and status=''pending'' and requester_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and target_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and decided_by is null and decision_reason is null and updated_at=created_at) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000013'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000013'')',
 'select public.admin_resolve_case(''verification'',''a0109900-0000-4000-8000-000000000013'',''approve'',''P10 rollback mentor approve'')',
 'select exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at is null)
 and exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000013'' and status=''pending'' and decided_by is null and decision_reason is null and updated_at=created_at)
 and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000013'')
 and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000013'')',
 false, array['42501|Verification approvals are paused pending private evidence review']::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'mentor reject: timestamp, decision, actor, audit and notification', '1e35f371-57e2-432e-9aaa-c5e363ad6e9f', 'update public.mentor_profiles set verified_at=''2001-01-01T00:00:00Z''::timestamptz where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''',
 'select exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at is not null) and exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000014'' and status=''pending'' and requester_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and target_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'') and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000014'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000014'')',
 'select public.admin_resolve_case(''verification'',''a0109900-0000-4000-8000-000000000014'',''reject'',''P10 rollback mentor reject'')',
 'select exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at is null)
 and exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000014'' and status=''rejected'' and decided_by=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'' and decision_reason=''P10 rollback mentor reject'' and updated_at=transaction_timestamp())
 and (select count(*) from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000014'')=1
 and exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000014'' and target_type=''verification'' and action=''verification_reject'' and actor_id=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'' and metadata=jsonb_build_object(''decision'',''reject'',''reason'',''P10 rollback mentor reject'',''target_type'',''mentor'',''target_id'',''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''::uuid))
 and (select count(*) from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000014'')=1
 and exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000014'' and recipient_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and kind=''admin_case_update'' and payload=jsonb_build_object(''case_type'',''verification'',''decision'',''reject'') and read_at is null)', true, array[]::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'startup approval paused: no timestamp, decision, audit or notification', '1e35f371-57e2-432e-9aaa-c5e363ad6e9f', null,
 'select exists(select 1 from public.startups where id=''a0109900-0000-4000-8000-000000000001'' and owner_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and verified_at is null and updated_at=created_at) and exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000015'' and status=''pending'' and requester_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and target_type=''startup'' and target_id=''a0109900-0000-4000-8000-000000000001'' and decided_by is null and decision_reason is null and updated_at=created_at) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000015'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000015'')',
 'select public.admin_resolve_case(''verification'',''a0109900-0000-4000-8000-000000000015'',''approve'',''P10 paused startup approval'')',
 'select exists(select 1 from public.startups where id=''a0109900-0000-4000-8000-000000000001'' and verified_at is null and updated_at=created_at) and exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000015'' and status=''pending'' and decided_by is null and decision_reason is null and updated_at=created_at) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000015'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000015'')',
 false, array['42501|Verification approvals are paused pending private evidence review']::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'investor verified_at UPDATE denied', '90000000-0000-4000-8000-000000000003', null,
 'select exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at is null)',
 'update public.investor_profiles set verified_at=now() where user_id=''90000000-0000-4000-8000-000000000003''',
 'select exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at is null)', false, array['42501|permission denied for table investor_profiles','P0001|Protected investor verification','42501|new row violates row-level security policy for table "investor_profiles"']::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'investor verified_at INSERT denied', '9eb7f3fb-f133-4a37-83dd-2382b93741f5', 'update public.profiles set role=''investor'' where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5''',
 'select exists(select 1 from public.profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and role=''investor'') and not exists(select 1 from public.investor_profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')',
 'insert into public.investor_profiles(user_id,verified_at) values(''9eb7f3fb-f133-4a37-83dd-2382b93741f5'',now())',
 'select not exists(select 1 from public.investor_profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')', false, array['42501|new row violates row-level security policy for table "investor_profiles"']::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'investor legitimate unverified INSERT', '9eb7f3fb-f133-4a37-83dd-2382b93741f5', 'update public.profiles set role=''investor'' where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5''',
 'select exists(select 1 from public.profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and role=''investor'') and not exists(select 1 from public.investor_profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')',
 'insert into public.investor_profiles(user_id,verified_at) values(''9eb7f3fb-f133-4a37-83dd-2382b93741f5'',null)',
 'select exists(select 1 from public.investor_profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and verified_at is null)', true, array['42501|new row violates row-level security policy for table "investor_profiles"']::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'investor legitimate profile edit', '90000000-0000-4000-8000-000000000003', null,
 'select exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at is null)',
 'update public.investor_profiles set thesis=''P10 legitimate edit'' where user_id=''90000000-0000-4000-8000-000000000003''',
 'select exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and thesis=''P10 legitimate edit'' and verified_at is null)', true, array[]::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'mentor verified_at UPDATE denied', '80da51ab-1c45-4586-adb3-e99ecaa5bbd2', null,
 'select exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at is null)',
 'update public.mentor_profiles set verified_at=now() where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''',
 'select exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at is null)', false, array['42501|permission denied for table mentor_profiles','P0001|Protected mentor verification','42501|new row violates row-level security policy for table "mentor_profiles"']::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'mentor verified_at INSERT denied', '9eb7f3fb-f133-4a37-83dd-2382b93741f5', 'update public.profiles set role=''mentor'' where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5''',
 'select exists(select 1 from public.profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and role=''mentor'') and not exists(select 1 from public.mentor_profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')',
 'insert into public.mentor_profiles(user_id,verified_at) values(''9eb7f3fb-f133-4a37-83dd-2382b93741f5'',now())',
 'select not exists(select 1 from public.mentor_profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')', false, array['42501|new row violates row-level security policy for table "mentor_profiles"']::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'mentor legitimate unverified INSERT', '9eb7f3fb-f133-4a37-83dd-2382b93741f5', 'update public.profiles set role=''mentor'' where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5''',
 'select exists(select 1 from public.profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and role=''mentor'') and not exists(select 1 from public.mentor_profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')',
 'insert into public.mentor_profiles(user_id,verified_at) values(''9eb7f3fb-f133-4a37-83dd-2382b93741f5'',null)',
 'select exists(select 1 from public.mentor_profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and verified_at is null)', true, array['42501|new row violates row-level security policy for table "mentor_profiles"']::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'mentor legitimate profile edit', '80da51ab-1c45-4586-adb3-e99ecaa5bbd2', null,
 'select exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at is null)',
 'update public.mentor_profiles set headline=''P10 legitimate edit'' where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''',
 'select exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and headline=''P10 legitimate edit'' and verified_at is null)', true, array[]::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'Founder verified_at UPDATE denied', '9eb7f3fb-f133-4a37-83dd-2382b93741f5', null,
 'select exists(select 1 from public.startups where id=''a0109900-0000-4000-8000-000000000001'' and owner_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and verified_at is null)',
 'update public.startups set verified_at=now() where id=''a0109900-0000-4000-8000-000000000001''',
 'select exists(select 1 from public.startups where id=''a0109900-0000-4000-8000-000000000001'' and verified_at is null)', false, array['42501|permission denied for table startups']::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'Founder verified_at INSERT denied', '9eb7f3fb-f133-4a37-83dd-2382b93741f5', null,
 'select exists(select 1 from public.profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and role=''founder'' and onboarding_status=''complete'') and not exists(select 1 from public.startups where id=''a0109900-0000-4000-8000-000000000020'')',
 'insert into public.startups(id,owner_id,slug,name,status,verified_at) values(''a0109900-0000-4000-8000-000000000020'',''9eb7f3fb-f133-4a37-83dd-2382b93741f5'',''p10-rollback-insert'',''Synthetic insert'',''draft'',now())',
 'select not exists(select 1 from public.startups where id=''a0109900-0000-4000-8000-000000000020'')', false, array['42501|new row violates row-level security policy for table "startups"']::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'Founder legitimate draft INSERT', '9eb7f3fb-f133-4a37-83dd-2382b93741f5', null,
 'select exists(select 1 from public.profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and role=''founder'' and onboarding_status=''complete'') and not exists(select 1 from public.startups where id=''a0109900-0000-4000-8000-000000000020'')',
 'insert into public.startups(id,owner_id,slug,name,status,verified_at) values(''a0109900-0000-4000-8000-000000000020'',''9eb7f3fb-f133-4a37-83dd-2382b93741f5'',''p10-rollback-insert'',''Synthetic insert'',''draft'',null)',
 'select exists(select 1 from public.startups where id=''a0109900-0000-4000-8000-000000000020'' and owner_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and status=''draft'' and verified_at is null)', true, array['42501|new row violates row-level security policy for table "startups"']::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'Founder suspension reversal denied', '9eb7f3fb-f133-4a37-83dd-2382b93741f5', null,
 'select exists(select 1 from public.startups where id=''a0109900-0000-4000-8000-000000000002'' and owner_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and status=''suspended'')',
 'update public.startups set status=''published'' where id=''a0109900-0000-4000-8000-000000000002''',
 'select exists(select 1 from public.startups where id=''a0109900-0000-4000-8000-000000000002'' and status=''suspended'')', false, array['42501|new row violates row-level security policy for table "startups"']::text[], true);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'Founder legitimate draft edit', '9eb7f3fb-f133-4a37-83dd-2382b93741f5', null,
 'select exists(select 1 from public.startups where id=''a0109900-0000-4000-8000-000000000001'' and status=''draft'' and owner_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')',
 'update public.startups set description=''P10 owner edit'' where id=''a0109900-0000-4000-8000-000000000001''',
 'select exists(select 1 from public.startups where id=''a0109900-0000-4000-8000-000000000001'' and description=''P10 owner edit'')', true, array[]::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'Author cannot republish administratively removed posts', '9eb7f3fb-f133-4a37-83dd-2382b93741f5', null,
 'select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000003'' and author_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and status=''removed'')',
 'update public.posts set status=''published'' where id=''a0109900-0000-4000-8000-000000000003''',
 'select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000003'' and status=''removed'')', false, array['42501|new row violates row-level security policy for table "posts"']::text[], true);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'Author cannot republish administratively removed comments', '9eb7f3fb-f133-4a37-83dd-2382b93741f5', null,
 'select exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000005'' and author_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and status=''removed'')',
 'update public.comments set status=''published'' where id=''a0109900-0000-4000-8000-000000000005''',
 'select exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000005'' and status=''removed'')', false, array['42501|new row violates row-level security policy for table "comments"']::text[], true);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'Author legitimate posts body edit', '9eb7f3fb-f133-4a37-83dd-2382b93741f5', null,
 'select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and author_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and status=''published'')',
 'update public.posts set body=''P10 legitimate content edit'' where id=''a0109900-0000-4000-8000-000000000004''',
 'select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and body=''P10 legitimate content edit'' and status=''published'')', true, array[]::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'Author legitimate comments body edit', '9eb7f3fb-f133-4a37-83dd-2382b93741f5', null,
 'select exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and author_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and status=''published'')',
 'update public.comments set body=''P10 legitimate content edit'' where id=''a0109900-0000-4000-8000-000000000006''',
 'select exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and body=''P10 legitimate content edit'' and status=''published'')', true, array[]::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'Founder admin RPC denied on pending case', '9eb7f3fb-f133-4a37-83dd-2382b93741f5', null,
 'select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000015'' and status=''pending'' and target_id=''a0109900-0000-4000-8000-000000000001'')',
 'select public.admin_resolve_case(''verification'',''a0109900-0000-4000-8000-000000000015'',''approve'',''P10 unauthorized attempt'')',
 'select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000015'' and status=''pending'' and decided_by is null and decision_reason is null) and exists(select 1 from public.startups where id=''a0109900-0000-4000-8000-000000000001'' and verified_at is null) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000015'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000015'')', false, array['42501|Administrator access required']::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'Investor admin RPC denied on pending case', '90000000-0000-4000-8000-000000000003', null,
 'select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000015'' and status=''pending'' and target_id=''a0109900-0000-4000-8000-000000000001'')',
 'select public.admin_resolve_case(''verification'',''a0109900-0000-4000-8000-000000000015'',''approve'',''P10 unauthorized attempt'')',
 'select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000015'' and status=''pending'' and decided_by is null and decision_reason is null) and exists(select 1 from public.startups where id=''a0109900-0000-4000-8000-000000000001'' and verified_at is null) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000015'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000015'')', false, array['42501|Administrator access required']::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'Investor cross-owner startup verification request', '90000000-0000-4000-8000-000000000003', null,
 'select exists(select 1 from public.startups where id=''a0109900-0000-4000-8000-000000000001'' and owner_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')',
 'insert into public.verification_requests(id,requester_id,target_type,target_id,status) values(''a0109900-0000-4000-8000-000000000021'',''90000000-0000-4000-8000-000000000003'',''startup'',''a0109900-0000-4000-8000-000000000001'',''pending'')',
 'select not exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000021'')', false, array['42501|new row violates row-level security policy for table "verification_requests"']::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'Founder cross-owner mentor verification request', '9eb7f3fb-f133-4a37-83dd-2382b93741f5', null,
 'select exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'')',
 'insert into public.verification_requests(id,requester_id,target_type,target_id,status) values(''a0109900-0000-4000-8000-000000000021'',''9eb7f3fb-f133-4a37-83dd-2382b93741f5'',''mentor'',''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'',''pending'')',
 'select not exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000021'')', false, array['42501|new row violates row-level security policy for table "verification_requests"']::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'Founder legitimate own startup verification request', '9eb7f3fb-f133-4a37-83dd-2382b93741f5', null,
 'select exists(select 1 from public.startups where id=''a0109900-0000-4000-8000-000000000001'' and owner_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')',
 'insert into public.verification_requests(id,requester_id,target_type,target_id,status) values(''a0109900-0000-4000-8000-000000000021'',''9eb7f3fb-f133-4a37-83dd-2382b93741f5'',''startup'',''a0109900-0000-4000-8000-000000000001'',''pending'')',
 'select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000021'' and requester_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and target_id=''a0109900-0000-4000-8000-000000000001'' and status=''pending'')', true, array['42501|new row violates row-level security policy for table "verification_requests"']::text[], false);

insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values (
 'Investor legitimate own profile verification request', '90000000-0000-4000-8000-000000000003', null,
 'select exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'')',
 'insert into public.verification_requests(id,requester_id,target_type,target_id,status) values(''a0109900-0000-4000-8000-000000000021'',''90000000-0000-4000-8000-000000000003'',''investor'',''90000000-0000-4000-8000-000000000003'',''pending'')',
 'select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000021'' and requester_id=''90000000-0000-4000-8000-000000000003'' and target_id=''90000000-0000-4000-8000-000000000003'' and status=''pending'')', true, array['42501|new row violates row-level security policy for table "verification_requests"']::text[], false);

-- Direct moderation writes must be denied for admins and non-admins alike.
-- The service role and trusted DB operators remain separate from JWT users.
insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,allow_zero) values
 ('Admin direct report UPDATE denied','1e35f371-57e2-432e-9aaa-c5e363ad6e9f',null,
  'select status=''open'' and moderator_id is null and resolution is null from public.reports where id=''a0109900-0000-4000-8000-000000000031'' and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000031'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000031'')',
  'update public.reports set status=''resolved'',moderator_id=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'',resolution=''unauthorized direct admin update'' where id=''a0109900-0000-4000-8000-000000000031''',
  'select status=''open'' and moderator_id is null and resolution is null from public.reports where id=''a0109900-0000-4000-8000-000000000031'' and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000031'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000031'')', false, array['42501|permission denied for table reports']::text[], false),
 ('Admin direct verification UPDATE denied','1e35f371-57e2-432e-9aaa-c5e363ad6e9f',null,
  'select status=''pending'' and decided_by is null and decision_reason is null from public.verification_requests where id=''a0109900-0000-4000-8000-000000000015'' and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000015'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000015'')',
  'update public.verification_requests set status=''approved'',decided_by=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'',decision_reason=''unauthorized direct admin update'' where id=''a0109900-0000-4000-8000-000000000015''',
  'select status=''pending'' and decided_by is null and decision_reason is null from public.verification_requests where id=''a0109900-0000-4000-8000-000000000015'' and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000015'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000015'')', false, array['42501|permission denied for table verification_requests']::text[], false),
 ('Founder direct report UPDATE denied','9eb7f3fb-f133-4a37-83dd-2382b93741f5',null,
  'select status=''open'' and moderator_id is null and resolution is null from public.reports where id=''a0109900-0000-4000-8000-000000000031'' and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000031'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000031'')',
  'update public.reports set status=''resolved'',moderator_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'',resolution=''unauthorized founder update'' where id=''a0109900-0000-4000-8000-000000000031''',
  'select status=''open'' and moderator_id is null and resolution is null from public.reports where id=''a0109900-0000-4000-8000-000000000031'' and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000031'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000031'')', false, array['42501|permission denied for table reports']::text[], false),
 ('Founder direct verification UPDATE denied','9eb7f3fb-f133-4a37-83dd-2382b93741f5',null,
  'select status=''pending'' and decided_by is null and decision_reason is null from public.verification_requests where id=''a0109900-0000-4000-8000-000000000015'' and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000015'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000015'')',
  'update public.verification_requests set status=''approved'',decided_by=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'',decision_reason=''unauthorized founder update'' where id=''a0109900-0000-4000-8000-000000000015''',
  'select status=''pending'' and decided_by is null and decision_reason is null from public.verification_requests where id=''a0109900-0000-4000-8000-000000000015'' and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000015'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000015'')', false, array['42501|permission denied for table verification_requests']::text[], false),
 ('Admin report resolve RPC is atomic and emits one audit and notification','1e35f371-57e2-432e-9aaa-c5e363ad6e9f',null,
  'select r.status=''open'' and p.status=''published'' and not exists(select 1 from public.audit_logs where target_id=r.id) and not exists(select 1 from public.notifications where entity_id=r.id) from public.reports r join public.posts p on p.id=r.target_id where r.id=''a0109900-0000-4000-8000-000000000031''',
  'select public.admin_resolve_case(''report'',''a0109900-0000-4000-8000-000000000031'',''resolve'',''P10 audited report resolve'')',
  'select r.status=''resolved'' and r.moderator_id=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'' and r.resolution=''P10 audited report resolve'' and r.updated_at=transaction_timestamp() and p.status=''removed'' and (select count(*) from public.audit_logs where target_id=r.id)=1 and exists(select 1 from public.audit_logs where target_id=r.id and target_type=''report'' and action=''report_resolve'' and actor_id=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'' and metadata=jsonb_build_object(''decision'',''resolve'',''reason'',''P10 audited report resolve'',''target_type'',''post'',''target_id'',''a0109900-0000-4000-8000-000000000004''::uuid)) and (select count(*) from public.notifications where entity_id=r.id)=1 and exists(select 1 from public.notifications where entity_id=r.id and recipient_id=r.reporter_id and kind=''admin_case_update'' and payload=jsonb_build_object(''case_type'',''report'',''decision'',''resolve'')) from public.reports r join public.posts p on p.id=''a0109900-0000-4000-8000-000000000004'' where r.id=''a0109900-0000-4000-8000-000000000031''', true, array[]::text[], false),
 ('Admin report dismiss RPC is atomic and emits one audit and notification','1e35f371-57e2-432e-9aaa-c5e363ad6e9f',null,
  'select r.status=''open'' and c.status=''published'' and not exists(select 1 from public.audit_logs where target_id=r.id) and not exists(select 1 from public.notifications where entity_id=r.id) from public.reports r join public.comments c on c.id=r.target_id where r.id=''a0109900-0000-4000-8000-000000000032''',
  'select public.admin_resolve_case(''report'',''a0109900-0000-4000-8000-000000000032'',''dismiss'',''P10 audited report dismiss'')',
  'select r.status=''dismissed'' and r.moderator_id=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'' and r.resolution=''P10 audited report dismiss'' and r.updated_at=transaction_timestamp() and c.status=''published'' and (select count(*) from public.audit_logs where target_id=r.id)=1 and exists(select 1 from public.audit_logs where target_id=r.id and target_type=''report'' and action=''report_dismiss'' and actor_id=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'' and metadata=jsonb_build_object(''decision'',''dismiss'',''reason'',''P10 audited report dismiss'',''target_type'',''comment'',''target_id'',''a0109900-0000-4000-8000-000000000006''::uuid)) and (select count(*) from public.notifications where entity_id=r.id)=1 and exists(select 1 from public.notifications where entity_id=r.id and recipient_id=r.reporter_id and kind=''admin_case_update'' and payload=jsonb_build_object(''case_type'',''report'',''decision'',''dismiss'')) from public.reports r join public.comments c on c.id=''a0109900-0000-4000-8000-000000000006'' where r.id=''a0109900-0000-4000-8000-000000000032''', true, array[]::text[], false);

-- Original 33 cases remain unchanged. Additional review cases follow.
alter table p10_cases add column execution_role text not null default 'authenticated' check(execution_role in ('anon','authenticated','postgres'));
insert into p10_cases(test,actor,setup_sql,pre_sql,command_sql,post_sql,allowed,expected_errors,execution_role) values
('investor edit with timestamp null','90000000-0000-4000-8000-000000000003','update public.investor_profiles set verified_at=null where user_id=''90000000-0000-4000-8000-000000000003''','select exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at is not distinct from null and thesis is distinct from ''Edited'') and exists(select 1 from public.profiles where user_id=''90000000-0000-4000-8000-000000000003'' and role=''investor'')','update public.investor_profiles set thesis=''Edited'' where user_id=''90000000-0000-4000-8000-000000000003''','select thesis=''Edited'' and verified_at is not distinct from null from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003''',true,array[]::text[],'authenticated'),
('investor edit with timestamp ''2026-01-01''::timestamptz','90000000-0000-4000-8000-000000000003','update public.investor_profiles set verified_at=''2026-01-01''::timestamptz where user_id=''90000000-0000-4000-8000-000000000003''','select exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at is not distinct from ''2026-01-01''::timestamptz and thesis is distinct from ''Edited'') and exists(select 1 from public.profiles where user_id=''90000000-0000-4000-8000-000000000003'' and role=''investor'')','update public.investor_profiles set thesis=''Edited'' where user_id=''90000000-0000-4000-8000-000000000003''','select thesis=''Edited'' and verified_at is not distinct from ''2026-01-01''::timestamptz from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003''',true,array[]::text[],'authenticated'),
('investor verified timestamp protected now()','90000000-0000-4000-8000-000000000003','update public.investor_profiles set verified_at=''2026-01-01'' where user_id=''90000000-0000-4000-8000-000000000003''','select exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at=''2026-01-01''::timestamptz) and exists(select 1 from public.profiles where user_id=''90000000-0000-4000-8000-000000000003'' and role=''investor'')','update public.investor_profiles set verified_at=now() where user_id=''90000000-0000-4000-8000-000000000003''','select verified_at=''2026-01-01''::timestamptz from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003''',false,array['42501|permission denied for table investor_profiles']::text[],'authenticated'),
('investor verified timestamp protected null','90000000-0000-4000-8000-000000000003','update public.investor_profiles set verified_at=''2026-01-01'' where user_id=''90000000-0000-4000-8000-000000000003''','select exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at=''2026-01-01''::timestamptz) and exists(select 1 from public.profiles where user_id=''90000000-0000-4000-8000-000000000003'' and role=''investor'')','update public.investor_profiles set verified_at=null where user_id=''90000000-0000-4000-8000-000000000003''','select verified_at=''2026-01-01''::timestamptz from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003''',false,array['42501|permission denied for table investor_profiles']::text[],'authenticated'),
('investor missing profile INSERT denied','90000000-0000-4000-8000-000000000003','delete from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003''','select not exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'') and exists(select 1 from public.profiles where user_id=''90000000-0000-4000-8000-000000000003'' and role=''investor'') and not exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000021'')','insert into public.verification_requests(id,requester_id,target_type,target_id) values(''a0109900-0000-4000-8000-000000000021'',''90000000-0000-4000-8000-000000000003'',''investor'',''90000000-0000-4000-8000-000000000003'')','select not exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000021'')',false,array['42501|new row violates row-level security policy for table "verification_requests"']::text[],'authenticated'),
('investor missing approve','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','delete from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003''','select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000011'' and requester_id=''90000000-0000-4000-8000-000000000003'' and target_type=''investor'' and target_id=''90000000-0000-4000-8000-000000000003'' and status=''pending'' and decided_by is null and decision_reason is null) and exists(select 1 from public.profiles where user_id=''90000000-0000-4000-8000-000000000003'' and role=''investor'') and not exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at is null) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000011'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000011'')','select public.admin_resolve_case(''verification'',''a0109900-0000-4000-8000-000000000011'',''approve'',''Malformed target test'')','select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000011'' and status=''pending'' and decided_by is null and decision_reason is null) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000011'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000011'') and not exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at is null) and exists(select 1 from public.profiles where user_id=''90000000-0000-4000-8000-000000000003'' and role=''investor'')',false,array['22023|Verification target is missing or no longer authorized']::text[],'authenticated'),
('investor missing reject','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','delete from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003''','select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000011'' and requester_id=''90000000-0000-4000-8000-000000000003'' and target_type=''investor'' and target_id=''90000000-0000-4000-8000-000000000003'' and status=''pending'' and decided_by is null and decision_reason is null) and exists(select 1 from public.profiles where user_id=''90000000-0000-4000-8000-000000000003'' and role=''investor'') and not exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at is null) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000011'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000011'')','select public.admin_resolve_case(''verification'',''a0109900-0000-4000-8000-000000000011'',''reject'',''Malformed target test'')','select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000011'' and requester_id=''90000000-0000-4000-8000-000000000003'' and status=''rejected'' and decided_by=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'' and decision_reason=''Malformed target test'') and (select count(*) from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000011'')=1 and exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000011'' and actor_id=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'' and action=''verification_reject'' and target_type=''verification'' and metadata=jsonb_build_object(''decision'',''reject'',''reason'',''Malformed target test'',''target_type'',''investor'',''target_id'',''90000000-0000-4000-8000-000000000003''::uuid)) and (select count(*) from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000011'')=1 and exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000011'' and recipient_id=''90000000-0000-4000-8000-000000000003'' and kind=''admin_case_update'' and payload=jsonb_build_object(''case_type'',''verification'',''decision'',''reject'')) and not exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at is null) and exists(select 1 from public.profiles where user_id=''90000000-0000-4000-8000-000000000003'' and role=''investor'')',true,array[]::text[],'authenticated'),
('investor role changed approve','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','update public.profiles set role=''talent'' where user_id=''90000000-0000-4000-8000-000000000003''','select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000011'' and requester_id=''90000000-0000-4000-8000-000000000003'' and target_type=''investor'' and target_id=''90000000-0000-4000-8000-000000000003'' and status=''pending'' and decided_by is null and decision_reason is null) and exists(select 1 from public.profiles where user_id=''90000000-0000-4000-8000-000000000003'' and role=''talent'') and exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at is null) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000011'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000011'')','select public.admin_resolve_case(''verification'',''a0109900-0000-4000-8000-000000000011'',''approve'',''Malformed target test'')','select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000011'' and status=''pending'' and decided_by is null and decision_reason is null) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000011'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000011'') and exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at is null) and exists(select 1 from public.profiles where user_id=''90000000-0000-4000-8000-000000000003'' and role=''talent'')',false,array['22023|Verification target is missing or no longer authorized']::text[],'authenticated'),
('investor role changed reject','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','update public.profiles set role=''talent'' where user_id=''90000000-0000-4000-8000-000000000003''','select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000011'' and requester_id=''90000000-0000-4000-8000-000000000003'' and target_type=''investor'' and target_id=''90000000-0000-4000-8000-000000000003'' and status=''pending'' and decided_by is null and decision_reason is null) and exists(select 1 from public.profiles where user_id=''90000000-0000-4000-8000-000000000003'' and role=''talent'') and exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at is null) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000011'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000011'')','select public.admin_resolve_case(''verification'',''a0109900-0000-4000-8000-000000000011'',''reject'',''Malformed target test'')','select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000011'' and requester_id=''90000000-0000-4000-8000-000000000003'' and status=''rejected'' and decided_by=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'' and decision_reason=''Malformed target test'') and (select count(*) from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000011'')=1 and exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000011'' and actor_id=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'' and action=''verification_reject'' and target_type=''verification'' and metadata=jsonb_build_object(''decision'',''reject'',''reason'',''Malformed target test'',''target_type'',''investor'',''target_id'',''90000000-0000-4000-8000-000000000003''::uuid)) and (select count(*) from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000011'')=1 and exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000011'' and recipient_id=''90000000-0000-4000-8000-000000000003'' and kind=''admin_case_update'' and payload=jsonb_build_object(''case_type'',''verification'',''decision'',''reject'')) and exists(select 1 from public.investor_profiles where user_id=''90000000-0000-4000-8000-000000000003'' and verified_at is null) and exists(select 1 from public.profiles where user_id=''90000000-0000-4000-8000-000000000003'' and role=''talent'')',true,array[]::text[],'authenticated'),
('mentor edit with timestamp null','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','update public.mentor_profiles set verified_at=null where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''','select exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at is not distinct from null and headline is distinct from ''Edited'') and exists(select 1 from public.profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and role=''mentor'')','update public.mentor_profiles set headline=''Edited'' where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''','select headline=''Edited'' and verified_at is not distinct from null from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''',true,array[]::text[],'authenticated'),
('mentor edit with timestamp ''2026-01-01''::timestamptz','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','update public.mentor_profiles set verified_at=''2026-01-01''::timestamptz where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''','select exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at is not distinct from ''2026-01-01''::timestamptz and headline is distinct from ''Edited'') and exists(select 1 from public.profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and role=''mentor'')','update public.mentor_profiles set headline=''Edited'' where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''','select headline=''Edited'' and verified_at is not distinct from ''2026-01-01''::timestamptz from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''',true,array[]::text[],'authenticated'),
('mentor verified timestamp protected now()','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','update public.mentor_profiles set verified_at=''2026-01-01'' where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''','select exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at=''2026-01-01''::timestamptz) and exists(select 1 from public.profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and role=''mentor'')','update public.mentor_profiles set verified_at=now() where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''','select verified_at=''2026-01-01''::timestamptz from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''',false,array['42501|permission denied for table mentor_profiles']::text[],'authenticated'),
('mentor verified timestamp protected null','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','update public.mentor_profiles set verified_at=''2026-01-01'' where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''','select exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at=''2026-01-01''::timestamptz) and exists(select 1 from public.profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and role=''mentor'')','update public.mentor_profiles set verified_at=null where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''','select verified_at=''2026-01-01''::timestamptz from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''',false,array['42501|permission denied for table mentor_profiles']::text[],'authenticated'),
('mentor missing profile INSERT denied','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','delete from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''','select not exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'') and exists(select 1 from public.profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and role=''mentor'') and not exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000021'')','insert into public.verification_requests(id,requester_id,target_type,target_id) values(''a0109900-0000-4000-8000-000000000021'',''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'',''mentor'',''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'')','select not exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000021'')',false,array['42501|new row violates row-level security policy for table "verification_requests"']::text[],'authenticated'),
('mentor missing approve','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','delete from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''','select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000013'' and requester_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and target_type=''mentor'' and target_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and status=''pending'' and decided_by is null and decision_reason is null) and exists(select 1 from public.profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and role=''mentor'') and not exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at is null) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000013'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000013'')','select public.admin_resolve_case(''verification'',''a0109900-0000-4000-8000-000000000013'',''approve'',''Malformed target test'')','select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000013'' and status=''pending'' and decided_by is null and decision_reason is null) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000013'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000013'') and not exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at is null) and exists(select 1 from public.profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and role=''mentor'')',false,array['22023|Verification target is missing or no longer authorized']::text[],'authenticated'),
('mentor missing reject','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','delete from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''','select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000013'' and requester_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and target_type=''mentor'' and target_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and status=''pending'' and decided_by is null and decision_reason is null) and exists(select 1 from public.profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and role=''mentor'') and not exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at is null) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000013'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000013'')','select public.admin_resolve_case(''verification'',''a0109900-0000-4000-8000-000000000013'',''reject'',''Malformed target test'')','select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000013'' and requester_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and status=''rejected'' and decided_by=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'' and decision_reason=''Malformed target test'') and (select count(*) from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000013'')=1 and exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000013'' and actor_id=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'' and action=''verification_reject'' and target_type=''verification'' and metadata=jsonb_build_object(''decision'',''reject'',''reason'',''Malformed target test'',''target_type'',''mentor'',''target_id'',''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''::uuid)) and (select count(*) from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000013'')=1 and exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000013'' and recipient_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and kind=''admin_case_update'' and payload=jsonb_build_object(''case_type'',''verification'',''decision'',''reject'')) and not exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at is null) and exists(select 1 from public.profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and role=''mentor'')',true,array[]::text[],'authenticated'),
('mentor role changed approve','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','update public.profiles set role=''talent'' where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''','select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000013'' and requester_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and target_type=''mentor'' and target_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and status=''pending'' and decided_by is null and decision_reason is null) and exists(select 1 from public.profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and role=''talent'') and exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at is null) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000013'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000013'')','select public.admin_resolve_case(''verification'',''a0109900-0000-4000-8000-000000000013'',''approve'',''Malformed target test'')','select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000013'' and status=''pending'' and decided_by is null and decision_reason is null) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000013'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000013'') and exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at is null) and exists(select 1 from public.profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and role=''talent'')',false,array['22023|Verification target is missing or no longer authorized']::text[],'authenticated'),
('mentor role changed reject','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','update public.profiles set role=''talent'' where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''','select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000013'' and requester_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and target_type=''mentor'' and target_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and status=''pending'' and decided_by is null and decision_reason is null) and exists(select 1 from public.profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and role=''talent'') and exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at is null) and not exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000013'') and not exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000013'')','select public.admin_resolve_case(''verification'',''a0109900-0000-4000-8000-000000000013'',''reject'',''Malformed target test'')','select exists(select 1 from public.verification_requests where id=''a0109900-0000-4000-8000-000000000013'' and requester_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and status=''rejected'' and decided_by=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'' and decision_reason=''Malformed target test'') and (select count(*) from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000013'')=1 and exists(select 1 from public.audit_logs where target_id=''a0109900-0000-4000-8000-000000000013'' and actor_id=''1e35f371-57e2-432e-9aaa-c5e363ad6e9f'' and action=''verification_reject'' and target_type=''verification'' and metadata=jsonb_build_object(''decision'',''reject'',''reason'',''Malformed target test'',''target_type'',''mentor'',''target_id'',''80da51ab-1c45-4586-adb3-e99ecaa5bbd2''::uuid)) and (select count(*) from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000013'')=1 and exists(select 1 from public.notifications where entity_id=''a0109900-0000-4000-8000-000000000013'' and recipient_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and kind=''admin_case_update'' and payload=jsonb_build_object(''case_type'',''verification'',''decision'',''reject'')) and exists(select 1 from public.mentor_profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and verified_at is null) and exists(select 1 from public.profiles where user_id=''80da51ab-1c45-4586-adb3-e99ecaa5bbd2'' and role=''talent'')',true,array[]::text[],'authenticated'),
('Comment published guest denied','90000000-0000-4000-8000-000000000003','update public.posts set status=''published'' where id=''a0109900-0000-4000-8000-000000000004''','select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and status=''published'') and exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and post_id=''a0109900-0000-4000-8000-000000000004'' and status=''published'' and author_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')','select 1 where (select count(*) from public.comments where id=''a0109900-0000-4000-8000-000000000006'')=1','select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and status=''published'') and exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and post_id=''a0109900-0000-4000-8000-000000000004'' and status=''published'')',false,array['42501|permission denied for table comments']::text[],'anon'),
('Comment published unrelated','90000000-0000-4000-8000-000000000003','update public.posts set status=''published'' where id=''a0109900-0000-4000-8000-000000000004''','select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and status=''published'') and exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and post_id=''a0109900-0000-4000-8000-000000000004'' and status=''published'' and author_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')','select 1 where (select count(*) from public.comments where id=''a0109900-0000-4000-8000-000000000006'')=1','select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and status=''published'') and exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and post_id=''a0109900-0000-4000-8000-000000000004'' and status=''published'')',true,array[]::text[],'authenticated'),
('Comment published author','9eb7f3fb-f133-4a37-83dd-2382b93741f5','update public.posts set status=''published'' where id=''a0109900-0000-4000-8000-000000000004''','select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and status=''published'') and exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and post_id=''a0109900-0000-4000-8000-000000000004'' and status=''published'' and author_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')','select 1 where (select count(*) from public.comments where id=''a0109900-0000-4000-8000-000000000006'')=1','select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and status=''published'') and exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and post_id=''a0109900-0000-4000-8000-000000000004'' and status=''published'')',true,array[]::text[],'authenticated'),
('Comment published admin','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','update public.posts set status=''published'' where id=''a0109900-0000-4000-8000-000000000004''','select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and status=''published'') and exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and post_id=''a0109900-0000-4000-8000-000000000004'' and status=''published'' and author_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')','select 1 where (select count(*) from public.comments where id=''a0109900-0000-4000-8000-000000000006'')=1','select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and status=''published'') and exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and post_id=''a0109900-0000-4000-8000-000000000004'' and status=''published'')',true,array[]::text[],'authenticated'),
('Comment removed guest denied','90000000-0000-4000-8000-000000000003','update public.posts set status=''removed'' where id=''a0109900-0000-4000-8000-000000000004''','select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and status=''removed'') and exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and post_id=''a0109900-0000-4000-8000-000000000004'' and status=''published'' and author_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')','select 1 where (select count(*) from public.comments where id=''a0109900-0000-4000-8000-000000000006'')=0','select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and status=''removed'') and exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and post_id=''a0109900-0000-4000-8000-000000000004'' and status=''published'')',false,array['42501|permission denied for table comments']::text[],'anon'),
('Comment removed unrelated','90000000-0000-4000-8000-000000000003','update public.posts set status=''removed'' where id=''a0109900-0000-4000-8000-000000000004''','select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and status=''removed'') and exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and post_id=''a0109900-0000-4000-8000-000000000004'' and status=''published'' and author_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')','select 1 where (select count(*) from public.comments where id=''a0109900-0000-4000-8000-000000000006'')=0','select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and status=''removed'') and exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and post_id=''a0109900-0000-4000-8000-000000000004'' and status=''published'')',true,array[]::text[],'authenticated'),
('Comment removed author','9eb7f3fb-f133-4a37-83dd-2382b93741f5','update public.posts set status=''removed'' where id=''a0109900-0000-4000-8000-000000000004''','select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and status=''removed'') and exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and post_id=''a0109900-0000-4000-8000-000000000004'' and status=''published'' and author_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')','select 1 where (select count(*) from public.comments where id=''a0109900-0000-4000-8000-000000000006'')=1','select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and status=''removed'') and exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and post_id=''a0109900-0000-4000-8000-000000000004'' and status=''published'')',true,array[]::text[],'authenticated'),
('Comment removed admin','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','update public.posts set status=''removed'' where id=''a0109900-0000-4000-8000-000000000004''','select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and status=''removed'') and exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and post_id=''a0109900-0000-4000-8000-000000000004'' and status=''published'' and author_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')','select 1 where (select count(*) from public.comments where id=''a0109900-0000-4000-8000-000000000006'')=1','select exists(select 1 from public.posts where id=''a0109900-0000-4000-8000-000000000004'' and status=''removed'') and exists(select 1 from public.comments where id=''a0109900-0000-4000-8000-000000000006'' and post_id=''a0109900-0000-4000-8000-000000000004'' and status=''published'')',true,array[]::text[],'authenticated'),
('founder provisioning denied','9eb7f3fb-f133-4a37-83dd-2382b93741f5',null,'select exists(select 1 from public.profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and role=''founder'' and onboarding_status=''complete'') and has_function_privilege(''postgres'',''private.provision_admin(uuid)'',''EXECUTE'')','select private.provision_admin(''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')','select role=''founder'' from public.profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5''',false,array['42501|permission denied for function provision_admin']::text[],'authenticated'),
('admin provisioning denied','1e35f371-57e2-432e-9aaa-c5e363ad6e9f',null,'select exists(select 1 from public.profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and role=''founder'' and onboarding_status=''complete'') and has_function_privilege(''postgres'',''private.provision_admin(uuid)'',''EXECUTE'')','select private.provision_admin(''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')','select role=''founder'' from public.profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5''',false,array['42501|permission denied for function provision_admin']::text[],'authenticated'),
('Postgres provisioning succeeds','9eb7f3fb-f133-4a37-83dd-2382b93741f5',null,'select exists(select 1 from public.profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5'' and role=''founder'' and onboarding_status=''complete'') and has_function_privilege(''postgres'',''private.provision_admin(uuid)'',''EXECUTE'')','select private.provision_admin(''9eb7f3fb-f133-4a37-83dd-2382b93741f5'')','select role=''admin'' from public.profiles where user_id=''9eb7f3fb-f133-4a37-83dd-2382b93741f5''',true,array[]::text[],'postgres');

-- Driver is SECURITY INVOKER (DO), not a SECURITY DEFINER authorization shortcut.
-- Original cases and admin RPCs use authenticated; extra visibility/operator cases
-- explicitly use anon or postgres. Every case still rolls back independently.
do $run$
declare
 c record; ok boolean; rows_changed bigint; err text; outcome text; detail text;
 captured jsonb := '[]'::jsonb;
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

  -- All application fixtures are created inside this exception subtransaction.
  if to_regclass('private.admin_mfa_factors') is not null and not exists(
    select 1 from auth.mfa_factors where user_id='9eb7f3fb-f133-4a37-83dd-2382b93741f5' and status::text='verified'
  ) then
    insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at)
    values(gen_random_uuid(),'9eb7f3fb-f133-4a37-83dd-2382b93741f5','totp','verified',now(),now());
  end if;
  update public.profiles set role='investor',onboarding_status='complete' where user_id='90000000-0000-4000-8000-000000000003';
  update public.profiles set role='founder',onboarding_status='complete' where user_id='9eb7f3fb-f133-4a37-83dd-2382b93741f5';
  insert into public.investor_profiles(user_id,verified_at) values('90000000-0000-4000-8000-000000000003',null)
   on conflict(user_id) do update set verified_at=null;
  insert into public.mentor_profiles(user_id,verified_at) values('80da51ab-1c45-4586-adb3-e99ecaa5bbd2',null)
   on conflict(user_id) do update set verified_at=null;
  insert into public.startups(id,owner_id,slug,name,status) values
   ('a0109900-0000-4000-8000-000000000001','9eb7f3fb-f133-4a37-83dd-2382b93741f5','p10-rollback-owned','Synthetic rollback owned startup','draft'),
   ('a0109900-0000-4000-8000-000000000002','9eb7f3fb-f133-4a37-83dd-2382b93741f5','p10-rollback-suspended','Synthetic rollback suspended startup','suspended');
  -- Administrative removal is seeded by the trusted fixture role BEFORE attempts.
  -- A separate published parent makes comment republication independent of post visibility.
  insert into public.posts(id,author_id,body,status) values
   ('a0109900-0000-4000-8000-000000000003','9eb7f3fb-f133-4a37-83dd-2382b93741f5','Synthetic administratively removed post','removed'),
   ('a0109900-0000-4000-8000-000000000004','9eb7f3fb-f133-4a37-83dd-2382b93741f5','Synthetic published parent','published');
  insert into public.comments(id,post_id,author_id,body,status) values
   ('a0109900-0000-4000-8000-000000000005','a0109900-0000-4000-8000-000000000004','9eb7f3fb-f133-4a37-83dd-2382b93741f5','Synthetic administratively removed comment','removed'),
   ('a0109900-0000-4000-8000-000000000006','a0109900-0000-4000-8000-000000000004','9eb7f3fb-f133-4a37-83dd-2382b93741f5','Synthetic editable comment','published');
  insert into public.verification_requests(id,requester_id,target_type,target_id,status) values
   ('a0109900-0000-4000-8000-000000000011','90000000-0000-4000-8000-000000000003','investor','90000000-0000-4000-8000-000000000003','pending'),
   ('a0109900-0000-4000-8000-000000000012','90000000-0000-4000-8000-000000000003','investor','90000000-0000-4000-8000-000000000003','pending'),
   ('a0109900-0000-4000-8000-000000000013','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','mentor','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','pending'),
   ('a0109900-0000-4000-8000-000000000014','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','mentor','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','pending'),
   ('a0109900-0000-4000-8000-000000000015','9eb7f3fb-f133-4a37-83dd-2382b93741f5','startup','a0109900-0000-4000-8000-000000000001','pending');
  insert into public.reports(id,reporter_id,target_type,target_id,reason,status) values
   ('a0109900-0000-4000-8000-000000000031','9eb7f3fb-f133-4a37-83dd-2382b93741f5','post','a0109900-0000-4000-8000-000000000004','Synthetic report for resolution','open'),
   ('a0109900-0000-4000-8000-000000000032','9eb7f3fb-f133-4a37-83dd-2382b93741f5','comment','a0109900-0000-4000-8000-000000000006','Synthetic report for dismissal','open');

 for c in select * from p10_cases order by ordinal loop
  outcome := 'FAIL'; detail := 'test did not complete'; err := null; rows_changed := null;
  begin
   if c.setup_sql is not null then execute c.setup_sql; end if;
   execute c.pre_sql into ok;
   if ok is distinct from true then raise exception 'Fixture precondition failed'; end if;
   perform set_config('request.jwt.claim.sub', case when c.execution_role='anon' then '' else c.actor::text end, true);
   perform set_config('request.jwt.claim.role', c.execution_role, true);
   perform set_config('request.jwt.claims',
     jsonb_build_object('sub',case when c.execution_role='anon' then null else c.actor end,'role',c.execution_role,'aal','aal2','session_id',current_setting('phase15.test_session',true))::text,true);
   execute format('set local role %I',c.execution_role);
   if current_user <> c.execution_role or auth.uid() is distinct from (case when c.execution_role='anon' then null else c.actor end) then
     raise exception 'Authenticated execution context mismatch';
   end if;
   -- A statement error rolls back only the statement subtransaction.
   begin
    execute c.command_sql;
    get diagnostics rows_changed = row_count;
   exception when others then
    err := sqlstate || '|' || sqlerrm;
   end;
   reset role;
   execute c.post_sql into ok;
   if c.allowed then
    if err is null and rows_changed=1 and ok is true then
      outcome := 'PASS'; detail := 'one row/result; all privileged state assertions matched';
    else
      detail := format('Expected success: rows=%s postcondition=%s error=%s',
        coalesce(rows_changed::text,'NULL'),coalesce(ok::text,'NULL'),coalesce(err,'none'));
    end if;
   else
    if ok is true and
       ((err is not null and err=any(c.expected_errors))
        or (err is null and c.allow_zero and rows_changed=0)) then
      outcome := 'PASS';
      detail := case when err is null then
        'RLS filtered UPDATE: zero affected rows; existing fixture state unchanged'
        else 'Expected denial: ' || err || '; privileged state unchanged' end;
    else
      detail := format('Denial failed/unexpected error: rows=%s postcondition=%s error=%s',
        coalesce(rows_changed::text,'NULL'),coalesce(ok::text,'NULL'),coalesce(err,'none'));
    end if;
   end if;
   -- Always undo this test, including unexpectedly successful unauthorized writes.
   raise exception using errcode='P1099',message='rollback individual test';
  exception
   when sqlstate 'P1099' then null;
   when others then
    outcome := 'FAIL'; detail := 'Harness/fixture error: ' || sqlstate || '|' || sqlerrm;
  end;
  -- This per-test subtransaction restores role/JWT settings and application rows.
  reset role;
  captured := captured || jsonb_build_array(jsonb_build_object(
    'test',c.test,'result',outcome,'detail',detail));
 end loop;
  -- Roll back the entire fixture/test subtransaction, including trigger effects.
  raise exception using errcode='P10R0',message='rollback application fixtures';
 exception when sqlstate 'P10R0' then
  null;
 end;

 -- PL/pgSQL variables survive the exception subtransaction rollback.
 insert into p10_results(category,test,result,detail)
 select 'REGRESSION',x->>'test',x->>'result',x->>'detail'
 from jsonb_array_elements(captured) x;

 -- Verify complete profile snapshots after application rollback.
 insert into p10_results(category,test,result,detail)
 select 'CLEANUP','Original profile restored: '||i.label,
  case when to_jsonb(p) is not distinct from b.profile then 'PASS' else 'FAIL' end,
  'complete profiles row matches the pre-fixture snapshot'
 from p10_baseline b join p10_identity i using(user_id)
 left join public.profiles p using(user_id);

 insert into p10_results(category,test,result,detail)
 select 'CLEANUP','Original role-specific rows restored: '||i.label,
  case when (select to_jsonb(v) from public.investor_profiles v where v.user_id=b.user_id)
              is not distinct from b.investor
        and (select to_jsonb(v) from public.mentor_profiles v where v.user_id=b.user_id)
              is not distinct from b.mentor then 'PASS' else 'FAIL' end,
  'complete Investor and Mentor rows match their pre-fixture snapshots'
 from p10_baseline b join p10_identity i using(user_id);

 insert into p10_results(category,test,result,detail) values
  ('CLEANUP','No startup fixtures',case when not exists(select 1 from public.startups where id::text like 'a0109900-%') then 'PASS' else 'FAIL' end,'synthetic startup namespace is empty'),
  ('CLEANUP','No post fixtures',case when not exists(select 1 from public.posts where id::text like 'a0109900-%') then 'PASS' else 'FAIL' end,'synthetic post namespace is empty'),
  ('CLEANUP','No comment fixtures',case when not exists(select 1 from public.comments where id::text like 'a0109900-%') then 'PASS' else 'FAIL' end,'synthetic comment namespace is empty'),
  ('CLEANUP','No verification/report fixtures',case when not exists(select 1 from public.verification_requests where id::text like 'a0109900-%') and not exists(select 1 from public.reports where id::text like 'a0109900-%') then 'PASS' else 'FAIL' end,'synthetic verification and report namespaces are empty'),
  ('CLEANUP','No fixture audits',case when not exists(select 1 from public.audit_logs where target_id::text like 'a0109900-%') then 'PASS' else 'FAIL' end,'synthetic audit namespace is empty'),
  ('CLEANUP','No fixture notifications',case when not exists(select 1 from public.notifications where entity_id::text like 'a0109900-%') then 'PASS' else 'FAIL' end,'synthetic notification namespace is empty');
end $run$;

-- One result grid: the summary row includes every individual test and cleanup
-- assertion below. Temporary harness tables and any residual writes are removed
-- by the final outer rollback immediately after this statement.
select category||' TOTAL' as test,
 format('PASS=%s FAIL=%s',count(*) filter(where result='PASS'),count(*) filter(where result='FAIL')) as result,
 format('%s assertions',count(*)) as detail
from p10_results group by category
union all
select category||' / '||test,result,detail from p10_results
order by test;
rollback;
