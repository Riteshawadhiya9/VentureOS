-- Run as postgres on Testing after the Phase 15 migration is separately approved.
-- All fixture changes roll back before the result grid is populated.
begin;
set local lock_timeout='5s';
create temporary table p15_results(test text, passed boolean);
do $test$
declare
  actor uuid; candidate uuid; factor uuid; candidate_factor uuid; extra_factor uuid; sid uuid := gen_random_uuid();
  upload_prefix text := '/'||gen_random_uuid()::text||'/';
  results jsonb := '[]'; blocked boolean; i integer;
begin
  begin
    if current_user <> 'postgres' then raise exception 'Run as postgres'; end if;
    select user_id into actor from public.profiles where role='admin' order by user_id limit 1;
    if actor is null then raise exception 'A Testing Admin profile is required'; end if;
    delete from private.admin_mfa_factors where user_id=actor;
    select id into factor from auth.mfa_factors where user_id=actor
      and factor_type::text='totp' and status::text='verified' limit 1;
    if factor is null and not exists(select 1 from auth.mfa_factors where user_id=actor and status::text='verified') then
      factor := gen_random_uuid();
      insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at)
        values(factor,actor,'totp','verified',now(),now());
    end if;
    if factor is null or (select count(*) from auth.mfa_factors where user_id=actor and status::text='verified')<>1 then
      raise exception 'Select a Testing Admin with at most one verified TOTP factor';
    end if;
    insert into auth.sessions(id,user_id,factor_id,aal,created_at,updated_at)
      values(sid,actor,factor,'aal2',now(),now());
    perform set_config('request.jwt.claim.sub',actor::text,true);
    perform set_config('request.jwt.claims',jsonb_build_object('aal','aal2','session_id',sid)::text,true);
    execute 'set local role authenticated';
    results := results || jsonb_build_array(jsonb_build_object('test','Unmapped Admin denied at AAL2','passed',not public.admin_access_status()));
    reset role;
    insert into private.admin_mfa_factors(user_id,factor_id) values(actor,factor);
    execute 'set local role authenticated';
    results := results || jsonb_build_array(jsonb_build_object('test','Mapped Admin allowed at AAL2','passed',public.admin_access_status()));
    perform set_config('request.jwt.claims',jsonb_build_object('aal','aal1','session_id',sid)::text,true);
    results := results || jsonb_build_array(jsonb_build_object('test','Mapped Admin denied at AAL1','passed',not public.admin_access_status()));
    blocked := false;
    begin perform private.provision_admin(actor); exception when insufficient_privilege then blocked := true; end;
    results := results || jsonb_build_array(jsonb_build_object('test','API cannot provision Admin','passed',blocked));
    reset role;
    select user_id into candidate from public.profiles p where p.role<>'admin'
      and p.onboarding_status='complete' and not exists(
        select 1 from auth.mfa_factors f where f.user_id=p.user_id and f.status::text='verified'
      ) order by user_id limit 1;
    if candidate is null then raise exception 'A non-Admin Testing profile without verified factors is required'; end if;
    blocked := false;
    begin perform private.provision_admin(candidate);
    exception when insufficient_privilege then blocked := true; end;
    results := results || jsonb_build_array(jsonb_build_object('test','Operator cannot provision without TOTP','passed',blocked));
    candidate_factor := gen_random_uuid();
    insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at)
      values(candidate_factor,candidate,'totp','verified',now(),now());
    perform private.provision_admin(candidate);
    results := results || jsonb_build_array(jsonb_build_object('test','Operator provisions verified TOTP','passed',
      exists(select 1 from public.profiles where user_id=candidate and role='admin') and
      exists(select 1 from private.admin_mfa_factors where user_id=candidate and factor_id=candidate_factor)));
    extra_factor := gen_random_uuid();
    insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at)
      values(extra_factor,actor,'totp','verified',now(),now());
    perform set_config('request.jwt.claims',jsonb_build_object('aal','aal2','session_id',sid)::text,true);
    execute 'set local role authenticated';
    results := results || jsonb_build_array(jsonb_build_object('test','Additional verified factor denies Admin','passed',not public.admin_access_status()));
    reset role;
    delete from auth.mfa_factors where id=extra_factor;
    update auth.sessions set factor_id=null where id=sid;
    execute 'set local role authenticated';
    results := results || jsonb_build_array(jsonb_build_object('test','Session without approved factor denied','passed',not public.admin_access_status()));
    reset role;
    update auth.sessions set factor_id=candidate_factor where id=sid;
    execute 'set local role authenticated';
    results := results || jsonb_build_array(jsonb_build_object('test','Another user factor cannot satisfy session binding','passed',not public.admin_access_status()));
    reset role;
    update auth.sessions set factor_id=factor where id=sid;
    update auth.sessions set not_after=now()-interval '1 second' where id=sid;
    execute 'set local role authenticated';
    results := results || jsonb_build_array(jsonb_build_object('test','Expired session denied despite stale AAL2','passed',not public.admin_access_status()));
    reset role;
    update auth.sessions set not_after=null where id=sid;
    update auth.mfa_factors set status='unverified' where id=factor;
    execute 'set local role authenticated';
    results := results || jsonb_build_array(jsonb_build_object('test','Revoked bound factor denies stale AAL2','passed',not public.admin_access_status()));
    reset role;
    update auth.mfa_factors set status='verified' where id=factor;
    delete from auth.sessions where id=sid;
    execute 'set local role authenticated';
    results := results || jsonb_build_array(jsonb_build_object('test','Signed-out session denied despite stale AAL2','passed',not public.admin_access_status()));
    reset role;
    delete from private.phase15_rate_limits where user_id=actor and operation='upload:avatar';
    execute 'set local role authenticated';
    blocked := false;
    begin perform public.reserve_phase15_upload(actor,'avatar',actor::text||'/test.png');
    exception when insufficient_privilege then blocked := true; end;
    results := results || jsonb_build_array(jsonb_build_object('test','API cannot reserve uploads','passed',blocked));
    reset role;
    perform public.reserve_phase15_upload(actor,'avatar',actor::text||upload_prefix||'1.png');
    blocked := false;
    begin perform public.reserve_phase15_upload(actor,'avatar',actor::text||upload_prefix||'1.png');
    exception when unique_violation then blocked := true; end;
    results := results || jsonb_build_array(jsonb_build_object('test','Duplicate reservation cannot replay','passed',blocked));
    for i in 2..10 loop
      perform public.reserve_phase15_upload(actor,'avatar',actor::text||upload_prefix||i||'.png');
    end loop;
    blocked := false;
    begin perform public.reserve_phase15_upload(actor,'avatar',actor::text||upload_prefix||'overflow.png');
    exception when raise_exception then blocked := true; end;
    results := results || jsonb_build_array(jsonb_build_object('test','Upload quota blocks the eleventh reservation','passed',blocked));
    results := results || jsonb_build_array(jsonb_build_object('test','Reserved paths are not published','passed',
      not private.phase15_upload_owned('avatars',actor::text||upload_prefix||'1.png',actor)));
    blocked := false;
    begin perform public.finish_phase15_upload(actor,'avatars',actor::text||upload_prefix||'1.png',true);
    exception when raise_exception then blocked := true; end;
    results := results || jsonb_build_array(jsonb_build_object('test','Missing object cannot be finalized','passed',blocked and
      (select state='reserved' from private.phase15_upload_reservations where bucket='avatars' and object_name=actor::text||upload_prefix||'1.png')));
    blocked := public.finish_phase15_upload(actor,'avatars',actor::text||upload_prefix||'1.png',false);
    results := results || jsonb_build_array(jsonb_build_object('test','Failure moves reservation to cleanup','passed',blocked and
      (select state='cleanup' from private.phase15_upload_reservations where bucket='avatars' and object_name=actor::text||upload_prefix||'1.png')));
    perform public.complete_phase15_cleanup(actor,'avatars',actor::text||upload_prefix||'1.png');
    results := results || jsonb_build_array(jsonb_build_object('test','Cleanup retains a permanent replay barrier','passed',
      (select state='cleaned' from private.phase15_upload_reservations where bucket='avatars' and object_name=actor::text||upload_prefix||'1.png') and
      not public.finish_phase15_upload(actor,'avatars',actor::text||upload_prefix||'1.png',false)));
    update private.phase15_upload_reservations set state='ready' where bucket='avatars' and object_name=actor::text||upload_prefix||'2.png';
    execute 'set local role authenticated';
    results := results || jsonb_build_array(jsonb_build_object('test','Ready object is visible only to owner','passed',
      private.phase15_upload_owned('avatars',actor::text||upload_prefix||'2.png',actor) and
      not private.phase15_upload_owned('avatars',actor::text||upload_prefix||'2.png',candidate)));
    blocked := false;
    begin perform public.finish_phase15_upload(actor,'avatars',actor::text||upload_prefix||'2.png',false);
    exception when insufficient_privilege then blocked := true; end;
    results := results || jsonb_build_array(jsonb_build_object('test','API cannot finalize or release reservations','passed',blocked));
    reset role;
    results := results || jsonb_build_array(jsonb_build_object('test','Storage insert and update guards are restrictive','passed',
      (select count(*)=2 from pg_policy where polrelid='storage.objects'::regclass
        and not polpermissive and polname in ('phase15_no_insert','phase15_no_update'))));
    results := results || jsonb_build_array(jsonb_build_object('test','API roles cannot access upload control functions','passed',
      not has_function_privilege('anon','public.reserve_phase15_upload(uuid,text,text)','EXECUTE') and
      not has_function_privilege('authenticated','public.reserve_phase15_upload(uuid,text,text)','EXECUTE') and
      not has_function_privilege('anon','public.finish_phase15_upload(uuid,text,text,boolean)','EXECUTE') and
      not has_function_privilege('authenticated','public.finish_phase15_upload(uuid,text,text,boolean)','EXECUTE') and
      not has_function_privilege('anon','public.complete_phase15_cleanup(uuid,text,text)','EXECUTE') and
      not has_function_privilege('authenticated','public.complete_phase15_cleanup(uuid,text,text)','EXECUTE')));
    results := results || jsonb_build_array(jsonb_build_object('test','API roles cannot modify the reservation ledger','passed',
      not has_any_column_privilege('anon','private.phase15_upload_reservations','SELECT,INSERT,UPDATE') and
      not has_any_column_privilege('authenticated','private.phase15_upload_reservations','SELECT,INSERT,UPDATE') and
      not has_table_privilege('anon','private.phase15_upload_reservations','DELETE,TRUNCATE') and
      not has_table_privilege('authenticated','private.phase15_upload_reservations','DELETE,TRUNCATE')));
    update private.phase15_rate_limits set window_start=clock_timestamp()-interval '2 minutes'
      where user_id=actor and operation='upload:avatar';
    perform public.reserve_phase15_upload(actor,'avatar',actor::text||upload_prefix||'new-window.png');
    results := results || jsonb_build_array(jsonb_build_object('test','Quota resets after its window','passed',
      (select hits=1 from private.phase15_rate_limits where user_id=actor and operation='upload:avatar')));
    blocked := false;
    begin perform public.reserve_phase15_upload(actor,'unknown',actor::text||'/bad.png');
    exception when insufficient_privilege then blocked := true; end;
    results := results || jsonb_build_array(jsonb_build_object('test','Unknown upload kind denied','passed',blocked));
    delete from private.phase15_rate_limits where user_id=actor and operation='password';
    execute 'set local role authenticated';
    for i in 1..5 loop perform public.consume_password_quota(); end loop;
    blocked := false;
    begin perform public.consume_password_quota();
    exception when raise_exception then blocked := true; end;
    results := results || jsonb_build_array(jsonb_build_object('test','Password quota blocks the sixth attempt','passed',blocked));
    reset role;
    results := results || jsonb_build_array(jsonb_build_object('test','Message quota trigger enabled','passed',
      exists(select 1 from pg_trigger where tgrelid='public.messages'::regclass and tgname='phase15_message_rate_limit' and tgenabled='O')));
    raise exception using errcode='P0015',message='Rollback Phase 15 fixtures';
  exception when sqlstate 'P0015' then null;
  end;
  insert into p15_results select * from jsonb_to_recordset(results) as r(test text,passed boolean);
end $test$;
select test,case when passed then 'PASS' else 'FAIL' end as result from p15_results order by test;
rollback;
