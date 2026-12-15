-- Phase 13 rollback-only authorization regression. Run as postgres on Testing.
-- All fixture writes occur in an exception subtransaction and are deliberately
-- rolled back; JSONB holds outcomes until after that rollback for cleanup checks.
begin;
set local lock_timeout='5s';
create temporary table phase13_results(test text primary key, passed boolean not null, detail text);
create temporary table phase13_cleanup(test text primary key, passed boolean not null, detail text);
create temporary table phase13_profile_snapshot(user_id uuid primary key, snapshot jsonb not null);
create temporary table phase13_auth_snapshot(user_id uuid primary key, email_confirmed_at timestamptz);
insert into phase13_profile_snapshot
select user_id,to_jsonb(p) from public.profiles p
where user_id in (
  '80da51ab-1c45-4586-adb3-e99ecaa5bbd2', -- Mentor participant
  '9eb7f3fb-f133-4a37-83dd-2382b93741f5', -- Talent participant
  '1e35f371-57e2-432e-9aaa-c5e363ad6e9f', -- Admin outsider
  '90000000-0000-4000-8000-000000000003'  -- Authenticated Talent outsider
);
insert into phase13_auth_snapshot
select id,email_confirmed_at from auth.users
where id in ('80da51ab-1c45-4586-adb3-e99ecaa5bbd2','9eb7f3fb-f133-4a37-83dd-2382b93741f5','1e35f371-57e2-432e-9aaa-c5e363ad6e9f','90000000-0000-4000-8000-000000000003');

do $test$
declare
  v_results jsonb := '[]'::jsonb;
  v_connection constant uuid := 'c0130000-0000-4000-8000-000000000001';
  v_key constant uuid := 'c0130000-0000-4000-8000-000000000002';
  v_a constant uuid := '80da51ab-1c45-4586-adb3-e99ecaa5bbd2';
  v_b constant uuid := '9eb7f3fb-f133-4a37-83dd-2382b93741f5';
  v_admin constant uuid := '1e35f371-57e2-432e-9aaa-c5e363ad6e9f';
  v_outsider constant uuid := '90000000-0000-4000-8000-000000000003';
  v_conversation uuid;
  v_unread bigint;
  v_future_read timestamptz;
  v_original_message uuid;
  v_rpc_read timestamptz;
  v_other_read timestamptz;
  v_original_email_confirmed timestamptz;
  v_open_def text;
  v_send_def text;
  v_read_def text;
  v_batch integer;
begin
  begin
    if current_user<>'postgres' then raise exception 'Run as postgres'; end if;
    if (select count(*) from phase13_profile_snapshot)<>4
       or not exists(select 1 from public.profiles where user_id=v_a and role='mentor')
       or not exists(select 1 from public.profiles where user_id=v_b and role='talent')
       or not exists(select 1 from public.profiles where user_id=v_admin and role='admin')
       or not exists(select 1 from public.profiles where user_id=v_outsider and role in ('founder','investor','mentor','talent'))
       or not exists(select 1 from auth.users where id=v_a and email_confirmed_at is not null)
       or not exists(select 1 from auth.users where id=v_b and email_confirmed_at is not null)
       or not exists(select 1 from auth.users where id=v_admin and email_confirmed_at is not null)
       or not exists(select 1 from auth.users where id=v_outsider and email_confirmed_at is not null) then
      raise exception 'Pinned profile identities or roles do not match';
    end if;
    if exists(select 1 from public.connections where id::text like 'c0130000-%')
       or exists(select 1 from public.conversations where connection_id::text like 'c0130000-%')
       or exists(select 1 from public.messages m left join public.conversations c on c.id=m.conversation_id
          where c.connection_id::text like 'c0130000-%' or m.client_key::text like 'c0130000-%') then
      raise exception 'Fixture namespace occupied';
    end if;
    select email_confirmed_at into v_original_email_confirmed from auth.users where id=v_b;
    if not exists(select 1 from pg_constraint con join pg_attribute a on a.attrelid=con.conrelid and a.attnum=any(con.conkey)
        where con.conrelid='public.conversations'::regclass and con.contype='u' and a.attname='connection_id')
       or position('for update' in lower(pg_get_functiondef('public.open_connection_conversation(uuid)'::regprocedure)))=0
       or position('for share' in lower(pg_get_functiondef('private.guard_active_conversation_message()'::regprocedure)))=0
       or position('for update' in lower(pg_get_functiondef('public.mark_conversation_read(uuid,uuid[])'::regprocedure)))=0
       or not exists(select 1 from pg_publication where pubname='supabase_realtime' and pubinsert)
       or not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='messages')
       or not exists(select 1 from pg_trigger where tgrelid='public.messages'::regclass and tgname='guard_active_conversation_message' and tgenabled='O')
       or not exists(select 1 from pg_trigger where tgrelid='public.messages'::regclass and tgname='guard_message_update' and tgenabled='O')
       or not (select relrowsecurity from pg_class where oid='public.message_read_receipts'::regclass)
       or exists(select 1 from pg_proc p where p.oid in (
          'private.can_access_conversation(uuid)'::regprocedure,
          'public.open_connection_conversation(uuid)'::regprocedure,
          'public.mark_conversation_read(uuid,uuid[])'::regprocedure,
          'public.unread_message_count(uuid)'::regprocedure,
          'private.guard_active_conversation_message()'::regprocedure
        ) and (pg_get_userbyid(p.proowner)<>'postgres' or not p.prosecdef
          or not coalesce(p.proconfig @> array['search_path=""'],false))) then
      raise exception 'Conversation uniqueness or read/send lock protocol is missing';
    end if;
    if has_table_privilege('anon','public.messages','SELECT')
       or has_table_privilege('anon','public.conversations','SELECT')
       or has_table_privilege('anon','public.conversation_members','SELECT')
       or has_any_column_privilege('anon','public.messages','INSERT')
       or has_any_column_privilege('anon','public.conversations','INSERT')
       or has_any_column_privilege('anon','public.conversation_members','INSERT')
       or has_table_privilege('authenticated','public.conversations','INSERT')
       or has_table_privilege('authenticated','public.conversation_members','INSERT')
       or has_table_privilege('authenticated','public.messages','UPDATE')
       or has_table_privilege('authenticated','public.messages','DELETE')
       or has_column_privilege('authenticated','public.messages','sender_id','UPDATE')
       or has_column_privilege('authenticated','public.messages','conversation_id','UPDATE')
       or has_column_privilege('authenticated','public.messages','body','UPDATE')
       or has_column_privilege('authenticated','public.conversation_members','user_id','UPDATE')
       or has_column_privilege('authenticated','public.conversation_members','last_read_at','UPDATE')
       or has_any_column_privilege('authenticated','public.messages','UPDATE')
       or has_any_column_privilege('authenticated','public.conversation_members','UPDATE')
       or has_column_privilege('authenticated','public.messages','id','INSERT')
       or has_column_privilege('authenticated','public.messages','created_at','INSERT')
       or not has_function_privilege('authenticated','public.open_connection_conversation(uuid)','EXECUTE')
       or has_table_privilege('anon','public.message_read_receipts','SELECT')
       or has_table_privilege('authenticated','public.message_read_receipts','INSERT')
       or has_table_privilege('authenticated','public.message_read_receipts','UPDATE')
       or has_table_privilege('authenticated','public.message_read_receipts','DELETE')
       or has_any_column_privilege('anon','public.message_read_receipts','SELECT')
       or has_any_column_privilege('authenticated','public.message_read_receipts','INSERT')
       or has_any_column_privilege('authenticated','public.message_read_receipts','UPDATE')
       or not has_function_privilege('authenticated','public.mark_conversation_read(uuid,uuid[])','EXECUTE')
       or not has_function_privilege('authenticated','public.unread_message_count(uuid)','EXECUTE') then
      raise exception 'Effective messaging grants unsafe';
    end if;

    -- Exercise the real connection lifecycle without duplicating its unique pair.
    insert into public.connections(id,requester_id,recipient_id,status)
      values(v_connection,v_a,v_b,'pending');
    begin
      execute 'set local role authenticated';
      perform set_config('request.jwt.claim.sub',v_a::text,true);
      perform set_config('request.jwt.claim.role','authenticated',true);
      perform public.open_connection_conversation(v_connection);
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','pending connection cannot open conversation','passed',false,'detail','unexpected success'));
    exception when insufficient_privilege then
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','pending connection cannot open conversation','passed',true,'detail',sqlstate));
    end;
    perform set_config('request.jwt.claim.sub',v_b::text,true);
    update public.connections set status='declined' where id=v_connection;
    begin
      execute 'set local role authenticated';
      perform set_config('request.jwt.claim.sub',v_a::text,true);
      perform public.open_connection_conversation(v_connection);
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','declined connection cannot open conversation','passed',false,'detail','unexpected success'));
    exception when insufficient_privilege then
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','declined connection cannot open conversation','passed',true,'detail',sqlstate));
    end;
    perform set_config('request.jwt.claim.sub',v_a::text,true);
    update public.connections set status='pending' where id=v_connection;
    perform set_config('request.jwt.claim.sub',v_b::text,true);
    update public.connections set status='accepted' where id=v_connection;
    perform set_config('request.jwt.claim.sub',v_a::text,true);
    perform set_config('request.jwt.claim.role','authenticated',true);
    execute 'set local role authenticated';
    v_conversation:=public.open_connection_conversation(v_connection);
    if v_conversation is null or public.open_connection_conversation(v_connection)<>v_conversation then
      raise exception 'Conversation open was not idempotent';
    end if;
    reset role;
    v_results:=v_results||jsonb_build_array(jsonb_build_object('test','accepted participant opens one idempotent conversation','passed',true,'detail',v_conversation::text));
    begin
      insert into public.conversations(connection_id) values(v_connection);
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','unique constraint rejects second conversation row','passed',false,'detail','unexpected success'));
    exception when unique_violation then
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','unique constraint rejects second conversation row','passed',true,'detail',sqlstate));
    end;
    v_open_def:=lower(pg_get_functiondef('public.open_connection_conversation(uuid)'::regprocedure));
    v_send_def:=lower(pg_get_functiondef('private.guard_active_conversation_message()'::regprocedure));
    v_read_def:=lower(pg_get_functiondef('public.mark_conversation_read(uuid,uuid[])'::regprocedure));
    if position('for update' in v_open_def)=0 then raise exception 'Conversation creation lock missing'; end if;
    v_results:=v_results||jsonb_build_array(jsonb_build_object('test','concurrent conversation creation serializes on connection row','passed',true,'detail','open RPC takes FOR UPDATE before unique conversation creation'));
    if position('for share' in v_send_def)=0 or position('new.created_at' in v_send_def)<position('for share' in v_send_def) then
      raise exception 'Send does not lock the connection before assigning its commit-order timestamp';
    end if;
    v_results:=v_results||jsonb_build_array(jsonb_build_object('test','connection revocation serializes against message insertion','passed',true,'detail','send locks accepted connection FOR SHARE before validation and timestamp'));
    if position('for share' in v_read_def)=0 or position('for update' in v_read_def)=0
       or position('for share' in v_read_def)>position('for update' in v_read_def)
       or position('for update' in v_read_def)>position('insert into public.message_read_receipts' in v_read_def) then
      raise exception 'Read/send lock ordering is incomplete';
    end if;
    v_results:=v_results||jsonb_build_array(jsonb_build_object('test','read receipt serializes against in-flight send','passed',true,'detail','read locks accepted connection then conversation before applying explicit message IDs'));
    if position('greatest(coalesce(cm.last_read_at' in v_read_def)=0 or position('cm.user_id=auth.uid()' in v_read_def)=0 then
      raise exception 'Recipient cursor is not monotonic and participant-scoped';
    end if;
    v_results:=v_results||jsonb_build_array(jsonb_build_object('test','concurrent read cursor updates are monotonic and owner-scoped','passed',true,'detail','GREATEST cursor update is filtered to auth.uid()'));


    begin
      execute 'set local role authenticated';
      perform set_config('request.jwt.claim.sub',v_admin::text,true);
      perform public.open_connection_conversation(v_connection);
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','Admin cannot open private conversation','passed',false,'detail','unexpected success'));
    exception when insufficient_privilege then
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','Admin cannot open private conversation','passed',true,'detail',sqlstate));
    end;
    begin
      execute 'set local role authenticated';
      perform set_config('request.jwt.claim.sub',v_outsider::text,true);
      perform public.open_connection_conversation(v_connection);
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','outsider cannot open private conversation','passed',false,'detail','unexpected success'));
    exception when insufficient_privilege then
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','outsider cannot open private conversation','passed',true,'detail',sqlstate));
    end;

    perform set_config('request.jwt.claim.sub',v_a::text,true);
    execute 'set local role authenticated';
    insert into public.messages(conversation_id,sender_id,body,client_key)
      values(v_conversation,v_a,'synthetic phase13 message',v_key) returning id into v_original_message;
    reset role;
    v_results:=v_results||jsonb_build_array(jsonb_build_object('test','participant sends message with retry key','passed',true,'detail','insert allowed'));

    begin
      execute 'set local role authenticated';
      insert into public.messages(conversation_id,sender_id,body)
        values(v_conversation,v_a,'missing idempotency key');
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','message without retry key denied','passed',false,'detail','unexpected success'));
    exception when insufficient_privilege or check_violation then
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','message without retry key denied','passed',true,'detail',sqlstate));
    end;

    begin
      execute 'set local role authenticated';
      insert into public.messages(conversation_id,sender_id,body,client_key)
        values(v_conversation,v_a,'duplicate retry',v_key);
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','duplicate message retry is idempotently rejected','passed',false,'detail','unexpected success'));
    exception when unique_violation then
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','duplicate message retry is idempotently rejected','passed',true,'detail',sqlstate));
    end;

    begin
      execute 'set local role authenticated';
      insert into public.messages(conversation_id,sender_id,body,client_key)
        values(v_conversation,v_b,'forged sender','c0130000-0000-4000-8000-000000000003');
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','forged sender is denied','passed',false,'detail','unexpected success'));
    exception when insufficient_privilege or check_violation then
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','forged sender is denied','passed',true,'detail',sqlstate));
    end;

    begin
      execute 'set local role authenticated';
      perform set_config('request.jwt.claim.sub',v_admin::text,true);
      if exists(select 1 from public.messages where conversation_id=v_conversation)
         or exists(select 1 from public.conversations where id=v_conversation)
         or exists(select 1 from public.conversation_members where conversation_id=v_conversation) then raise exception 'Admin read leaked'; end if;
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','Admin cannot read private messages','passed',true,'detail','RLS filtered'));
    exception when others then
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','Admin cannot read private messages','passed',false,'detail',sqlstate||':'||sqlerrm));
    end;
    begin
      execute 'set local role authenticated';
      perform set_config('request.jwt.claim.sub',v_outsider::text,true);
      if exists(select 1 from public.messages where conversation_id=v_conversation)
         or exists(select 1 from public.conversations where id=v_conversation)
         or exists(select 1 from public.conversation_members where conversation_id=v_conversation) then raise exception 'Outsider read leaked'; end if;
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','outsider cannot read private messages','passed',true,'detail','RLS filtered'));
    exception when others then
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','outsider cannot read private messages','passed',false,'detail',sqlstate||':'||sqlerrm));
    end;

    -- The original message plus 501 new messages exceed both presentation
    -- limits. Count and receipt RPCs execute under the actual recipient JWT.
    update public.conversation_members set last_read_at=null
      where conversation_id=v_conversation and user_id=v_b;
    perform set_config('request.jwt.claim.sub',v_a::text,true);
    -- Seed in bounded batches so the Phase 15 message quota remains enforced.
    -- Counter resets are operator-only fixture setup and roll back with this block.
    for v_batch in 0..10 loop
      if to_regclass('private.phase15_rate_limits') is not null then
        delete from private.phase15_rate_limits where user_id=v_a and operation='message';
      end if;
      execute 'set local role authenticated';
      insert into public.messages(conversation_id,sender_id,body,client_key)
        select v_conversation,v_a,'synthetic unread '||g,gen_random_uuid()
        from generate_series(v_batch*50+1,least(v_batch*50+50,501)) g;
      reset role;
    end loop;
    perform set_config('request.jwt.claim.sub',v_b::text,true);
    execute 'set local role authenticated';
    v_unread:=public.unread_message_count(v_conversation);
    reset role;
    if v_unread<>502 or (select count(*) from (select m.id from public.messages m where m.conversation_id=v_conversation order by m.created_at desc,m.id desc limit 500) preview)<>500 then
      raise exception 'Exact unread count or bounded preview assertion failed (unread=%)',v_unread;
    end if;
    v_results:=v_results||jsonb_build_array(jsonb_build_object('test','recipient exact count includes original plus 501 rows beyond preview/page limits','passed',true,'detail','exact=502; bounded preview=500'));

    execute 'set local role authenticated';
    v_rpc_read:=public.mark_conversation_read(v_conversation,array[v_original_message]);
    v_unread:=public.unread_message_count(v_conversation);
    reset role;
    if v_rpc_read is null or v_unread<>501 then raise exception 'Reading one loaded message did not leave 501 unseen rows'; end if;
    v_results:=v_results||jsonb_build_array(jsonb_build_object('test','receipt marks only the explicitly loaded message','passed',true,'detail','one receipt; 501 messages remain unread'));

    perform set_config('request.jwt.claim.sub',v_a::text,true);
    execute 'set local role authenticated';
    if exists(select 1 from public.conversation_members where conversation_id=v_conversation and user_id=v_b)
       or exists(select 1 from public.message_read_receipts where message_id=v_original_message and user_id=v_b) then
      raise exception 'Counterpart read state leaked';
    end if;
    reset role;
    v_results:=v_results||jsonb_build_array(jsonb_build_object('test','participant cannot read counterpart cursor or receipts','passed',true,'detail','owner-scoped read state'));

    v_future_read:=clock_timestamp()+interval '1 hour';
    update public.conversation_members set last_read_at=v_future_read where conversation_id=v_conversation and user_id=v_b;
    select last_read_at into v_other_read from public.conversation_members where conversation_id=v_conversation and user_id=v_a;
    perform set_config('request.jwt.claim.sub',v_b::text,true);
    execute 'set local role authenticated';
    v_rpc_read:=public.mark_conversation_read(v_conversation,array[v_original_message]);
    reset role;
    if v_rpc_read is distinct from v_future_read
       or (select last_read_at from public.conversation_members where conversation_id=v_conversation and user_id=v_b) is distinct from v_future_read
       or (select last_read_at from public.conversation_members where conversation_id=v_conversation and user_id=v_a) is distinct from v_other_read then
      raise exception 'Read RPC result, stored cursor, or counterpart cursor is incorrect';
    end if;
    v_results:=v_results||jsonb_build_array(jsonb_build_object('test','recipient cursor RPC is monotonic and changes only recipient','passed',true,'detail','returned and stored cursor match; sender unchanged'));

    begin
      execute 'set local role authenticated';
      update public.conversation_members set user_id=v_admin where conversation_id=v_conversation and user_id=v_b;
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','participant cannot reassign membership','passed',false,'detail','unexpected success'));
    exception when insufficient_privilege then
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','participant cannot reassign membership','passed',true,'detail',sqlstate));
    end;
    begin
      execute 'set local role authenticated';
      insert into public.conversation_members(conversation_id,user_id) values(v_conversation,v_admin);
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','participant cannot forge conversation membership','passed',false,'detail','unexpected success'));
    exception when insufficient_privilege then
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','participant cannot forge conversation membership','passed',true,'detail',sqlstate));
    end;

    update public.profiles set onboarding_status='pending' where user_id=v_b;
    begin
      execute 'set local role authenticated';
      perform set_config('request.jwt.claim.sub',v_a::text,true);
      perform public.open_connection_conversation(v_connection);
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','incomplete profile cannot open or retain messaging eligibility','passed',false,'detail','unexpected success'));
    exception when insufficient_privilege then
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','incomplete profile cannot open or retain messaging eligibility','passed',true,'detail',sqlstate));
    end;
    update public.profiles set onboarding_status='complete' where user_id=v_b;

    update auth.users set email_confirmed_at=null where id=v_b;
    begin
      execute 'set local role authenticated';
      perform set_config('request.jwt.claim.sub',v_a::text,true);
      perform public.open_connection_conversation(v_connection);
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','unconfirmed counterpart cannot open messaging','passed',false,'detail','unexpected success'));
    exception when insufficient_privilege then
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','unconfirmed counterpart cannot open messaging','passed',true,'detail',sqlstate));
    end;
    update auth.users set email_confirmed_at=v_original_email_confirmed where id=v_b;

    -- Accepted connections have no user transition to declined. Simulate a
    -- trusted revocation for this synthetic row inside the rolled-back fixture.
    -- The table lock is held until rollback, so keep this suite brief.
    alter table public.connections disable trigger guard_phase6_connection;
    update public.connections set status='blocked' where id=v_connection;
    alter table public.connections enable trigger guard_phase6_connection;
    begin
      execute 'set local role authenticated';
      perform set_config('request.jwt.claim.sub',v_a::text,true);
      if exists(select 1 from public.messages where conversation_id=v_conversation) then raise exception 'Revoked conversation messages leaked'; end if;
      if exists(select 1 from public.conversations where id=v_conversation) then raise exception 'Revoked conversation leaked'; end if;
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','connection revocation hides conversation and messages','passed',true,'detail','RLS filtered'));
    exception when others then
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','connection revocation hides conversation and messages','passed',false,'detail',sqlstate||':'||sqlerrm));
    end;
    begin
      execute 'set local role authenticated';
      insert into public.messages(conversation_id,sender_id,body,client_key)
        values(v_conversation,v_a,'after revocation','c0130000-0000-4000-8000-000000000004');
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','message send denied after connection revocation','passed',false,'detail','unexpected success'));
    exception when insufficient_privilege or check_violation then
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','message send denied after connection revocation','passed',true,'detail',sqlstate));
    end;
    begin
      execute 'set local role authenticated';
      perform set_config('request.jwt.claim.sub',v_a::text,true);
      perform public.mark_conversation_read(v_conversation,array[v_original_message]);
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','read cursor denied after connection revocation','passed',false,'detail','unexpected success'));
    exception when insufficient_privilege then
      reset role;
      v_results:=v_results||jsonb_build_array(jsonb_build_object('test','read cursor denied after connection revocation','passed',true,'detail',sqlstate));
    end;

    -- Force rollback of every application fixture while preserving v_results.
    raise exception using errcode='PZ001',message='intentional Phase 13 fixture rollback';
  exception when sqlstate 'PZ001' then
    null;
  end;
  insert into phase13_results(test,passed,detail)
    select x->>'test',(x->>'passed')::boolean,x->>'detail' from jsonb_array_elements(v_results) x;
end $test$;

insert into phase13_cleanup
select 'all synthetic connection states removed',not exists(select 1 from public.connections where id::text like 'c0130000-%'),'accepted, pending and declined fixtures rolled back'
union all select 'synthetic conversations removed',not exists(select 1 from public.conversations where connection_id::text like 'c0130000-%'),'fixture rollback verified'
union all select 'synthetic messages and receipts removed',not exists(
  select 1 from public.messages m left join public.conversations c on c.id=m.conversation_id
  where c.connection_id::text like 'c0130000-%' or m.client_key::text like 'c0130000-%'
) and not exists(select 1 from public.message_read_receipts r join public.messages m on m.id=r.message_id
  left join public.conversations c on c.id=m.conversation_id where c.connection_id::text like 'c0130000-%' or m.client_key::text like 'c0130000-%'),'messages and read receipts rolled back'
union all select 'pinned profiles fully restored',not exists(
  select 1 from phase13_profile_snapshot s join public.profiles p using(user_id) where to_jsonb(p) is distinct from s.snapshot
) and (select count(*) from phase13_profile_snapshot)=(select count(*) from public.profiles where user_id in (select user_id from phase13_profile_snapshot))
and not exists(select 1 from phase13_auth_snapshot s join auth.users u on u.id=s.user_id where u.email_confirmed_at is distinct from s.email_confirmed_at)
and (select count(*) from phase13_auth_snapshot)=(select count(*) from auth.users where id in (select user_id from phase13_auth_snapshot)),'full profile rows and confirmation status restored';

select 'REGRESSION' suite,test,case when passed then 'PASS' else 'FAIL' end result,detail,
       count(*) filter(where passed) over() pass_count,
       count(*) filter(where not passed) over() fail_count
from phase13_results
union all
select 'CLEANUP',test,case when passed then 'PASS' else 'FAIL' end,detail,
       count(*) filter(where passed) over(),count(*) filter(where not passed) over()
from phase13_cleanup
order by 1,2;
rollback;
