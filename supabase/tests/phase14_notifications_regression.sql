-- Run as postgres on Testing after the proposed Phase 14 migration is approved.
-- Fixture changes are rolled back before cleanup is checked. No COMMIT is used.
begin;
set local lock_timeout='5s';
create temporary table p14_results(category text,test text,passed boolean);
create temporary table p14_profiles as select user_id,to_jsonb(p) snapshot from public.profiles p
 where user_id in ('80da51ab-1c45-4586-adb3-e99ecaa5bbd2','9eb7f3fb-f133-4a37-83dd-2382b93741f5','1e35f371-57e2-432e-9aaa-c5e363ad6e9f');
create temporary table p14_notifications as select id,to_jsonb(n) snapshot from public.notifications n
 where recipient_id in ('80da51ab-1c45-4586-adb3-e99ecaa5bbd2','9eb7f3fb-f133-4a37-83dd-2382b93741f5','1e35f371-57e2-432e-9aaa-c5e363ad6e9f');
do $test$
declare
  a constant uuid := '80da51ab-1c45-4586-adb3-e99ecaa5bbd2';
  b constant uuid := '9eb7f3fb-f133-4a37-83dd-2382b93741f5';
  admin constant uuid := '1e35f371-57e2-432e-9aaa-c5e363ad6e9f';
  conn constant uuid := 'c0140000-0000-4000-8000-000000000001';
  page_first constant uuid := 'c0140000-0000-4000-8000-000000000011';
  page_second constant uuid := 'c0140000-0000-4000-8000-000000000012';
  page_third constant uuid := 'c0140000-0000-4000-8000-000000000013';
  page_time constant timestamptz := '2000-01-01T00:00:00Z';
  v_conversation uuid; v_message uuid; v_notice uuid; v_other uuid; v_blocked boolean; v_first boolean; v_second boolean;
  results jsonb := '[]'; item jsonb;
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

    perform set_config('request.jwt.claims',jsonb_build_object('aal','aal2','session_id',current_setting('phase15.test_session',true))::text,true);
    if current_user <> 'postgres' or (select count(*) from p14_profiles)<>3
       or not exists(select 1 from public.profiles where user_id=a and role='mentor' and onboarding_status='complete')
       or not exists(select 1 from public.profiles where user_id=b and role='talent' and onboarding_status='complete')
       or not exists(select 1 from public.profiles where user_id=admin and role='admin') then
      raise exception 'Expected Testing identities are unavailable';
    end if;
    if exists(select 1 from public.connections where pair_low=least(a,b) and pair_high=greatest(a,b))
       or exists(select 1 from public.connections where id=conn)
       or exists(select 1 from public.notifications where id in (page_first,page_second,page_third))
       or exists(select 1 from public.messages where client_key='c0140000-0000-4000-8000-000000000003') then
      raise exception 'Synthetic fixture namespace or connection pair is occupied';
    end if;
    results := results || jsonb_build_array(jsonb_build_object('test','Recipient RLS and private Realtime authorization enabled','passed',
      (select relrowsecurity from pg_class where oid='public.notifications'::regclass)
      and (select relrowsecurity from pg_class where oid='realtime.messages'::regclass)
      and exists(select 1 from pg_policy where polrelid='realtime.messages'::regclass and polname='phase14_notification_topic_guard' and not polpermissive)
      and exists(select 1 from pg_trigger where tgrelid='public.notifications'::regclass and tgname='phase14_notification_insert_signal' and tgenabled='O')
      and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='notifications')));
    results := results || jsonb_build_array(jsonb_build_object('test','API cannot forge or directly update notifications','passed',
      not has_any_column_privilege('authenticated','public.notifications','INSERT')
      and not has_any_column_privilege('authenticated','public.notifications','UPDATE')
      and not has_table_privilege('authenticated','public.notifications','DELETE')
      and not has_any_column_privilege('anon','public.notifications','SELECT')
      and not has_function_privilege('authenticated','private.phase14_deliver(uuid,uuid,text,uuid,text,jsonb)','EXECUTE')
      and not has_function_privilege('anon','public.mark_all_notifications_read()','EXECUTE')));

    perform set_config('role','authenticated',true);
    perform set_config('request.jwt.claim.sub',a::text,true);
    perform set_config('request.jwt.claim.role','authenticated',true);
    insert into public.connections(id,requester_id,recipient_id,status) values(conn,a,b,'pending');
    perform set_config('role','postgres',true);
    select id into v_notice from public.notifications where recipient_id=b and kind='connection_request' and entity_id=conn;
    results := results || jsonb_build_array(jsonb_build_object('test','Request creates one recipient notification','passed',
      v_notice is not null and (select count(*) from public.notifications where recipient_id=b and kind='connection_request' and entity_id=conn)=1));

    perform set_config('role','authenticated',true);
    perform set_config('request.jwt.claim.sub',admin::text,true);
    results := results || jsonb_build_array(jsonb_build_object('test','Admin cannot read recipient notification','passed',
      not exists(select 1 from public.notifications where id=v_notice)));
    results := results || jsonb_build_array(jsonb_build_object('test','Admin cannot mark another recipient notification','passed',
      not public.mark_notification_read(v_notice)));
    v_blocked := false;
    begin
      insert into public.notifications(recipient_id,kind,entity_id) values(admin,'forged',conn);
    exception when insufficient_privilege then v_blocked := true; end;
    results := results || jsonb_build_array(jsonb_build_object('test','Direct forged notification denied','passed',v_blocked));

    perform set_config('request.jwt.claim.sub',b::text,true);
    results := results || jsonb_build_array(jsonb_build_object('test','Recipient sees own notification','passed',
      exists(select 1 from public.notifications where id=v_notice and read_at is null)));
    v_first := public.mark_notification_read(v_notice);
    v_second := public.mark_notification_read(v_notice);
    results := results || jsonb_build_array(jsonb_build_object('test','Recipient marks notification read once','passed',v_first and not v_second));
    update public.connections set status='accepted' where id=conn;
    v_conversation := public.open_connection_conversation(conn);
    perform set_config('request.jwt.claim.sub',a::text,true);
    insert into public.messages(conversation_id,sender_id,body,client_key)
      values(v_conversation,a,'Synthetic private message body','c0140000-0000-4000-8000-000000000003');
    perform set_config('role','postgres',true);
    select id into v_other from public.notifications where recipient_id=b and kind='message_received' and entity_id=v_conversation;
    results := results || jsonb_build_array(jsonb_build_object('test','Message notification contains no body','passed',
      v_other is not null and (select count(*) from public.notifications where recipient_id=b and kind='message_received' and entity_id=v_conversation)=1
      and exists(select 1 from public.notifications where id=v_other and payload='{}'::jsonb)));
    results := results || jsonb_build_array(jsonb_build_object('test','Acceptance creates requester notification','passed',
      (select count(*) from public.notifications where recipient_id=a and kind='connection_accepted' and entity_id=conn)=1));

    select id into v_message from public.messages where client_key='c0140000-0000-4000-8000-000000000003';
    perform private.phase14_deliver(b,a,'message_received',v_conversation,'message:' || v_message::text);
    results := results || jsonb_build_array(jsonb_build_object('test','Repeated delivery key is idempotent','passed',
      (select count(*) from public.notifications where recipient_id=b and kind='message_received' and entity_id=v_conversation)=1));
    insert into public.notifications(recipient_id,kind,entity_id,payload) values
      (b,'admin_case_update',conn,'{"case_type":"report","decision":"dismiss","reason":"private evidence"}');
    results := results || jsonb_build_array(jsonb_build_object('test','Admin notification excludes confidential reason','passed',
      exists(select 1 from public.notifications where recipient_id=b and kind='admin_case_update' and entity_id=conn
        and payload='{"case_type":"report","decision":"dismiss"}'::jsonb)));
    insert into public.notifications(id,recipient_id,kind,created_at) values
      (page_first,b,'page_fixture',page_time),(page_second,b,'page_fixture',page_time),(page_third,b,'page_fixture',page_time);

    perform set_config('role','anon',true);
    v_blocked := false;
    begin
      perform 1 from public.notifications limit 1;
    exception when insufficient_privilege then v_blocked := true; end;
    results := results || jsonb_build_array(jsonb_build_object('test','Anonymous notification reads denied','passed',v_blocked));
    perform set_config('role','authenticated',true);
    perform set_config('request.jwt.claim.sub',a::text,true);
    results := results || jsonb_build_array(jsonb_build_object('test','Ordinary nonrecipient cannot see message notification','passed',
      not exists(select 1 from public.notifications where id=v_other)));
    perform set_config('request.jwt.claim.sub',b::text,true);
    results := results || jsonb_build_array(jsonb_build_object('test','Keyset pagination handles equal timestamps without duplicates','passed',
      (select array_agg(id order by created_at desc,id desc) from public.notifications
       where kind='page_fixture' and (created_at,id)<(page_time,page_third))=array[page_second,page_first]));
    results := results || jsonb_build_array(jsonb_build_object('test','Unread count includes older notifications','passed',
      (select count(*) from public.notifications where recipient_id=b and kind='page_fixture' and read_at is null)=3));
    v_blocked := false;
    begin
      update public.notifications set read_at=now() where id=page_first;
    exception when insufficient_privilege then v_blocked := true; end;
    results := results || jsonb_build_array(jsonb_build_object('test','Direct read-state update denied','passed',v_blocked));
    perform public.mark_all_notifications_read();
    results := results || jsonb_build_array(jsonb_build_object('test','Mark all clears recipient unread count','passed',
      not exists(select 1 from public.notifications where recipient_id=b and read_at is null)));
    perform set_config('request.jwt.claim.sub',a::text,true);
    results := results || jsonb_build_array(jsonb_build_object('test','Mark all leaves other recipient unread','passed',
      exists(select 1 from public.notifications where id<>v_notice and entity_id=conn and kind='connection_accepted' and read_at is null)));
    perform set_config('role','postgres',true);
    raise exception using errcode='P1414',message='Rollback Phase 14 fixtures';
  exception when sqlstate 'P1414' then null;
  end;
  for item in select value from jsonb_array_elements(results) loop
    insert into p14_results values('regression',item->>'test',coalesce((item->>'passed')::boolean,false));
  end loop;
end $test$;
insert into p14_results values
 ('cleanup','Profile snapshots unchanged',not exists(select 1 from p14_profiles s full join public.profiles p on p.user_id=s.user_id
   where (s.user_id is not null or p.user_id in ('80da51ab-1c45-4586-adb3-e99ecaa5bbd2','9eb7f3fb-f133-4a37-83dd-2382b93741f5','1e35f371-57e2-432e-9aaa-c5e363ad6e9f')) and s.snapshot is distinct from to_jsonb(p))),
 ('cleanup','Notification snapshots unchanged',not exists(select 1 from p14_notifications s full join public.notifications n on n.id=s.id
   where (s.id is not null or n.recipient_id in ('80da51ab-1c45-4586-adb3-e99ecaa5bbd2','9eb7f3fb-f133-4a37-83dd-2382b93741f5','1e35f371-57e2-432e-9aaa-c5e363ad6e9f')) and s.snapshot is distinct from to_jsonb(n))),
 ('cleanup','Synthetic connection and message absent',not exists(select 1 from public.connections where id='c0140000-0000-4000-8000-000000000001') and not exists(select 1 from public.messages where client_key='c0140000-0000-4000-8000-000000000003'));
select category,test,case when passed then 'PASS' else 'FAIL' end as result from (
 select category,test,passed,1 as sort_order from p14_results
 union all select category,'TOTAL PASS',true,2 from p14_results where passed group by category
) r order by category,sort_order,test;
select category,count(*) filter(where passed) as pass,count(*) filter(where not passed) as fail from p14_results group by category order by category;
rollback;
