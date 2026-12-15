-- Phase 11 funding regression proposal. Run only on VentureOS-Testing after
-- separately approving/applying the Phase 11 migration. Execute as postgres.
-- Every application fixture and test mutation is undone by an exception
-- subtransaction; the outer ROLLBACK removes the temporary harness.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '90s';

create temp table p11_results(category text, test text, result text, detail text);
create temp table p11_cases(
  ordinal integer generated always as identity, test text, actor uuid,
  execution_role text, command_sql text, post_sql text,
  allowed boolean, expected_errors text[] default '{}',
  visibility_sql text
);
create temp table p11_profiles as
select user_id, to_jsonb(p) snapshot from public.profiles p
where user_id in ('1e35f371-57e2-432e-9aaa-c5e363ad6e9f',
                  '80da51ab-1c45-4586-adb3-e99ecaa5bbd2',
                  '9eb7f3fb-f133-4a37-83dd-2382b93741f5');

do $preflight$
begin
  if current_user <> 'postgres' then raise exception 'Run as SQL Editor postgres'; end if;
  if nullif(current_setting('app.settings.project_ref', true), '') is not null
     and current_setting('app.settings.project_ref', true) <> 'pfqiqtftlzzotprljjin' then
    raise exception 'Wrong project reference';
  end if;
  if (select count(*) from p11_profiles) <> 3
     or not exists(select 1 from public.profiles where user_id='1e35f371-57e2-432e-9aaa-c5e363ad6e9f' and role='admin')
     or not exists(select 1 from public.profiles where user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and role='mentor')
     or not exists(select 1 from public.profiles where user_id='9eb7f3fb-f133-4a37-83dd-2382b93741f5' and role='talent') then
    raise exception 'Pinned synthetic profile baseline changed; stop';
  end if;
  if exists(select 1 from public.funding_opportunities where id::text like 'b0110000-%')
     or exists(select 1 from public.funding_tracking where opportunity_id::text like 'b0110000-%')
     or exists(select 1 from public.audit_logs where target_id::text like 'b0110000-%') then
    raise exception 'Phase 11 fixture namespace occupied; stop';
  end if;
end $preflight$;

-- SELECT expressions return true only for the expected rows. Mutations use a
-- CTE so RLS-filtered writes return false and SQL errors are captured.
insert into p11_cases(test,actor,execution_role,command_sql,post_sql,allowed,expected_errors) values
('anon sees published listing',null,'anon',
 $sql$select count(*)=1 from public.funding_opportunities where id='b0110000-0000-4000-8000-000000000001'$sql$,
 'select true',true,'{}'),
('anon cannot see draft or archived',null,'anon',
 $sql$select count(*)=0 from public.funding_opportunities where id in ('b0110000-0000-4000-8000-000000000003','b0110000-0000-4000-8000-000000000004')$sql$,
 'select true',true,'{}'),
('member cannot see unpublished detail','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',
 $sql$select count(*)=0 from public.funding_opportunities where id='b0110000-0000-4000-8000-000000000003'$sql$,
 'select true',true,'{}'),
('non-admin cannot create opportunity','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',
 $sql$with x as (insert into public.funding_opportunities(id,title,source_url,status) values ('b0110000-0000-4000-8000-000000000010','Denied listing','https://official.example.org/','draft') returning id) select count(*)=1 from x$sql$,
 $sql$select not exists(select 1 from public.funding_opportunities where id='b0110000-0000-4000-8000-000000000010') and not exists(select 1 from public.audit_logs where target_id='b0110000-0000-4000-8000-000000000010')$sql$,false,array['42501']),
('non-admin cannot edit or archive published listing','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',
 $sql$with x as (update public.funding_opportunities set title='Tampered listing',status='archived' where id='b0110000-0000-4000-8000-000000000001' returning id) select count(*)=1 from x$sql$,
 $sql$select status='published' and title='Published test program' and not exists(select 1 from public.audit_logs where target_id='b0110000-0000-4000-8000-000000000001' and action in ('funding_update','funding_archive')) from public.funding_opportunities where id='b0110000-0000-4000-8000-000000000001'$sql$,false,array['42501']),
('admin can create draft','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','authenticated',
 $sql$with x as (insert into public.funding_opportunities(id,title,source_url,status,eligibility,source_version) values ('b0110000-0000-4000-8000-000000000010','Admin draft','https://official.example.org/','draft','Eligible founders may apply','Official page') returning id) select count(*)=1 from x$sql$,
 $sql$select exists(select 1 from public.funding_opportunities where id='b0110000-0000-4000-8000-000000000010' and status='draft') and (select count(*) from public.audit_logs where target_id='b0110000-0000-4000-8000-000000000010')=1 and exists(select 1 from public.audit_logs where target_id='b0110000-0000-4000-8000-000000000010' and action='funding_create' and actor_id='1e35f371-57e2-432e-9aaa-c5e363ad6e9f' and metadata->>'after_status'='draft')$sql$,true,'{}'),
('admin can publish draft','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','authenticated',
 $sql$with x as (update public.funding_opportunities set status='published' where id='b0110000-0000-4000-8000-000000000003' returning id) select count(*)=1 from x$sql$,
 $sql$select status='published' and (select count(*) from public.audit_logs where target_id='b0110000-0000-4000-8000-000000000003' and action='funding_publish')=1 and exists(select 1 from public.audit_logs where target_id='b0110000-0000-4000-8000-000000000003' and action='funding_publish' and actor_id='1e35f371-57e2-432e-9aaa-c5e363ad6e9f' and metadata->>'before_status'='draft' and metadata->>'after_status'='published') from public.funding_opportunities where id='b0110000-0000-4000-8000-000000000003'$sql$,true,'{}'),
('malformed HTTPS host rejected','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','authenticated',
 $sql$with x as (insert into public.funding_opportunities(id,title,source_url) values ('b0110000-0000-4000-8000-000000000011','Invalid link','https://') returning id) select count(*)=1 from x$sql$,
 $sql$select not exists(select 1 from public.funding_opportunities where id='b0110000-0000-4000-8000-000000000011') and not exists(select 1 from public.audit_logs where target_id='b0110000-0000-4000-8000-000000000011')$sql$,false,array['23514']),
('member can save published listing','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',
 $sql$with x as (insert into public.funding_tracking(user_id,opportunity_id,status) values ('80da51ab-1c45-4586-adb3-e99ecaa5bbd2','b0110000-0000-4000-8000-000000000002','saved') returning opportunity_id) select count(*)=1 from x$sql$,
 $sql$select exists(select 1 from public.funding_tracking where user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and opportunity_id='b0110000-0000-4000-8000-000000000002' and status='saved')$sql$,true,'{}'),
('duplicate save rejected','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',
 $sql$with x as (insert into public.funding_tracking(user_id,opportunity_id,status) values ('80da51ab-1c45-4586-adb3-e99ecaa5bbd2','b0110000-0000-4000-8000-000000000001','saved') returning opportunity_id) select count(*)=1 from x$sql$,
 $sql$select count(*)=1 from public.funding_tracking where user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and opportunity_id='b0110000-0000-4000-8000-000000000001'$sql$,false,array['23505']),
('draft cannot be saved','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',
 $sql$with x as (insert into public.funding_tracking(user_id,opportunity_id,status) values ('80da51ab-1c45-4586-adb3-e99ecaa5bbd2','b0110000-0000-4000-8000-000000000003','saved') returning opportunity_id) select count(*)=1 from x$sql$,
 $sql$select not exists(select 1 from public.funding_tracking where opportunity_id='b0110000-0000-4000-8000-000000000003')$sql$,false,array['42501']),
('archived listing cannot be saved','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',
 $sql$with x as (insert into public.funding_tracking(user_id,opportunity_id,status) values ('80da51ab-1c45-4586-adb3-e99ecaa5bbd2','b0110000-0000-4000-8000-000000000004','saved') returning opportunity_id) select count(*)=1 from x$sql$,
 $sql$select not exists(select 1 from public.funding_tracking where opportunity_id='b0110000-0000-4000-8000-000000000004')$sql$,false,array['42501']),
('other member cannot read tracking','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',
 $sql$select count(*)=0 from public.funding_tracking where user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and opportunity_id='b0110000-0000-4000-8000-000000000001'$sql$,
 'select true',true,'{}'),
('other member cannot change tracking','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',
 $sql$with x as (update public.funding_tracking set status='applied' where user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and opportunity_id='b0110000-0000-4000-8000-000000000001' returning opportunity_id) select count(*)=1 from x$sql$,
 $sql$select status='saved' from public.funding_tracking where user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and opportunity_id='b0110000-0000-4000-8000-000000000001'$sql$,false,array['42501']),
('other member cannot unsave tracking','9eb7f3fb-f133-4a37-83dd-2382b93741f5','authenticated',
 $sql$with x as (delete from public.funding_tracking where user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and opportunity_id='b0110000-0000-4000-8000-000000000001' returning opportunity_id) select count(*)=1 from x$sql$,
 $sql$select count(*)=1 from public.funding_tracking where user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and opportunity_id='b0110000-0000-4000-8000-000000000001'$sql$,false,array['42501']),
('owner can update personal status','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',
 $sql$with x as (update public.funding_tracking set status='planning' where user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and opportunity_id='b0110000-0000-4000-8000-000000000001' returning opportunity_id) select count(*)=1 from x$sql$,
 $sql$select status='planning' from public.funding_tracking where user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and opportunity_id='b0110000-0000-4000-8000-000000000001'$sql$,true,'{}'),
('owner cannot change opportunity ID','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',
 $sql$with x as (update public.funding_tracking set opportunity_id='b0110000-0000-4000-8000-000000000002' where user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and opportunity_id='b0110000-0000-4000-8000-000000000001' returning opportunity_id) select count(*)=1 from x$sql$,
 $sql$select count(*)=1 from public.funding_tracking where user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and opportunity_id='b0110000-0000-4000-8000-000000000001'$sql$,false,array['42501']),
('owner can unsave','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',
 $sql$with x as (delete from public.funding_tracking where user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and opportunity_id='b0110000-0000-4000-8000-000000000001' returning opportunity_id) select count(*)=1 from x$sql$,
 $sql$select not exists(select 1 from public.funding_tracking where user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and opportunity_id='b0110000-0000-4000-8000-000000000001')$sql$,true,'{}');

insert into p11_cases(test,actor,execution_role,command_sql,post_sql,allowed,expected_errors,visibility_sql) values
('ordinary user cannot forge funding audit','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',
 $sql$with x as (insert into public.audit_logs(actor_id,action,target_type,target_id,metadata) values ('80da51ab-1c45-4586-adb3-e99ecaa5bbd2','forged_funding','funding_opportunity','b0110000-0000-4000-8000-000000000001','{}') returning id) select count(*)=1 from x$sql$,
 $sql$select not exists(select 1 from public.audit_logs where target_id='b0110000-0000-4000-8000-000000000001' and action='forged_funding')$sql$,false,array['42501'],null),
('owner cannot reassign tracking user ID','80da51ab-1c45-4586-adb3-e99ecaa5bbd2','authenticated',
 $sql$with x as (update public.funding_tracking set user_id='9eb7f3fb-f133-4a37-83dd-2382b93741f5' where user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and opportunity_id='b0110000-0000-4000-8000-000000000001' returning user_id) select count(*)=1 from x$sql$,
 $sql$select exists(select 1 from public.funding_tracking where user_id='80da51ab-1c45-4586-adb3-e99ecaa5bbd2' and opportunity_id='b0110000-0000-4000-8000-000000000001' and status='saved') and not exists(select 1 from public.funding_tracking where user_id='9eb7f3fb-f133-4a37-83dd-2382b93741f5' and opportunity_id='b0110000-0000-4000-8000-000000000001')$sql$,false,array['42501'],null),
('admin edits opportunity with one audit','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','authenticated',
 $sql$with x as (update public.funding_opportunities set title='Updated test program',source_version='Official page revision 2' where id='b0110000-0000-4000-8000-000000000001' returning id) select count(*)=1 from x$sql$,
 $sql$select exists(select 1 from public.funding_opportunities where id='b0110000-0000-4000-8000-000000000001' and title='Updated test program' and status='published' and source_version='Official page revision 2') and (select count(*) from public.audit_logs where target_id='b0110000-0000-4000-8000-000000000001' and action='funding_update')=1 and exists(select 1 from public.audit_logs where target_id='b0110000-0000-4000-8000-000000000001' and action='funding_update' and actor_id='1e35f371-57e2-432e-9aaa-c5e363ad6e9f' and metadata->>'before_status'='published' and metadata->>'after_status'='published' and metadata->>'source_version'='Official page revision 2')$sql$,true,'{}',null),
('admin archives opportunity with audit and public denial','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','authenticated',
 $sql$with x as (update public.funding_opportunities set status='archived' where id='b0110000-0000-4000-8000-000000000001' returning id) select count(*)=1 from x$sql$,
 $sql$select exists(select 1 from public.funding_opportunities where id='b0110000-0000-4000-8000-000000000001' and status='archived') and (select count(*) from public.audit_logs where target_id='b0110000-0000-4000-8000-000000000001' and action='funding_archive')=1 and exists(select 1 from public.audit_logs where target_id='b0110000-0000-4000-8000-000000000001' and action='funding_archive' and actor_id='1e35f371-57e2-432e-9aaa-c5e363ad6e9f' and metadata->>'before_status'='published' and metadata->>'after_status'='archived')$sql$,true,'{}',
 $sql$select count(*)=0 from public.funding_opportunities where id='b0110000-0000-4000-8000-000000000001'$sql$);

do $run$
declare c record; passed boolean; command_ok boolean; post_ok boolean; visibility_ok boolean; err text; captured jsonb := '[]'::jsonb;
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

    insert into public.funding_opportunities(id,title,source_url,eligibility,status,source_version) values
      ('b0110000-0000-4000-8000-000000000001','Published test program','https://official.example.org/','Eligible founders may apply','published','Official page'),
      ('b0110000-0000-4000-8000-000000000002','Second test program','https://official.example.org/second','Eligible mentors may apply','published','Official page'),
      ('b0110000-0000-4000-8000-000000000003','Draft test program','https://official.example.org/draft','Eligible founders may apply','draft','Official page'),
      ('b0110000-0000-4000-8000-000000000004','Archived test program','https://official.example.org/archive','Eligible founders may apply','archived','Official page');
    insert into public.funding_tracking(user_id,opportunity_id,status) values
      ('80da51ab-1c45-4586-adb3-e99ecaa5bbd2','b0110000-0000-4000-8000-000000000001','saved');
    for c in select * from p11_cases order by ordinal loop
      command_ok := null; post_ok := null; visibility_ok := true; err := null; passed := false;
      begin
        perform set_config('request.jwt.claim.sub',coalesce(c.actor::text,''),true);
        perform set_config('request.jwt.claim.role',c.execution_role,true);
        perform set_config('request.jwt.claims',jsonb_build_object('sub',c.actor,'role',c.execution_role,'aal','aal2','session_id',current_setting('phase15.test_session',true))::text,true);
        execute format('set local role %I',c.execution_role);
        if current_user <> c.execution_role or auth.uid() is distinct from c.actor then raise exception 'Authorization context mismatch'; end if;
        begin
          execute c.command_sql into command_ok;
        exception when others then err := sqlstate; end;
        reset role;
        execute c.post_sql into post_ok;
        if c.visibility_sql is not null then
          perform set_config('request.jwt.claim.sub','',true);
          perform set_config('request.jwt.claim.role','anon',true);
          perform set_config('request.jwt.claims','{"sub":null,"role":"anon"}',true);
          execute 'set local role anon';
          if current_user <> 'anon' or auth.uid() is not null then raise exception 'Anonymous visibility context mismatch'; end if;
          execute c.visibility_sql into visibility_ok;
          reset role;
        end if;
        passed := post_ok is true and visibility_ok is true and (case when c.allowed then err is null and command_ok is true else command_ok is not true and (err is null or err=any(c.expected_errors)) end);
        raise exception using errcode='P11T0',message='roll back individual case';
      exception when sqlstate 'P11T0' then null;
        when others then passed := false; err := sqlstate || '|' || sqlerrm;
      end;
      reset role;
      captured := captured || jsonb_build_array(jsonb_build_object('test',c.test,'result',case when passed then 'PASS' else 'FAIL' end,'detail',coalesce(err,'command='||coalesce(command_ok::text,'null')||'; post='||coalesce(post_ok::text,'null'))));
    end loop;
    raise exception using errcode='P11R0',message='roll back all application fixtures';
  exception when sqlstate 'P11R0' then null; end;
  insert into p11_results(category,test,result,detail)
    select 'REGRESSION',x->>'test',x->>'result',x->>'detail' from jsonb_array_elements(captured) x;
  insert into p11_results(category,test,result,detail)
    select 'CLEANUP','Profile snapshot '||user_id,case when to_jsonb(p) is not distinct from snapshot then 'PASS' else 'FAIL' end,'complete profile row restored'
    from p11_profiles b left join public.profiles p using(user_id);
  insert into p11_results(category,test,result,detail)
    select 'CLEANUP','No funding fixtures',case when not exists(select 1 from public.funding_opportunities where id::text like 'b0110000-%') and not exists(select 1 from public.funding_tracking where opportunity_id::text like 'b0110000-%') and not exists(select 1 from public.audit_logs where target_id::text like 'b0110000-%') then 'PASS' else 'FAIL' end,'opportunity, tracking, and audit namespaces empty';
end $run$;

select category,test,result,detail,
  count(*) filter (where category='REGRESSION' and result='PASS') over () regression_pass,
  count(*) filter (where category='REGRESSION' and result='FAIL') over () regression_fail,
  count(*) filter (where category='CLEANUP' and result='PASS') over () cleanup_pass,
  count(*) filter (where category='CLEANUP' and result='FAIL') over () cleanup_fail
from p11_results order by category desc,test;
rollback;
