-- Notification delivery is derived from workflow rows inside their transactions.
alter table public.notifications add column event_key text;
create unique index notifications_event_once on public.notifications(recipient_id,event_key) where event_key is not null;
create index notifications_recipient_page on public.notifications(recipient_id,created_at desc,id desc);
create index notifications_recipient_unread on public.notifications(recipient_id) where read_at is null;

-- Remove both table and column grants. Fail closed if an inherited grant remains.
revoke all on public.notifications from public,anon,authenticated;
revoke insert(id,recipient_id,kind,entity_id,payload,read_at,created_at,event_key) on public.notifications from public,anon,authenticated;
revoke update(id,recipient_id,kind,entity_id,payload,read_at,created_at,event_key) on public.notifications from public,anon,authenticated;
grant select on public.notifications to authenticated;
drop policy if exists notifications_read_update on public.notifications;
do $$
begin
  if has_table_privilege('anon','public.notifications','SELECT')
     or has_any_column_privilege('anon','public.notifications','SELECT')
     or has_any_column_privilege('authenticated','public.notifications','INSERT')
     or has_any_column_privilege('authenticated','public.notifications','UPDATE')
     or has_table_privilege('authenticated','public.notifications','DELETE')
     or has_any_column_privilege('anon','public.notifications','INSERT')
     or has_any_column_privilege('anon','public.notifications','UPDATE')
     or has_table_privilege('anon','public.notifications','DELETE')
     or has_table_privilege('authenticated','public.notifications','TRUNCATE,TRIGGER')
     or has_table_privilege('anon','public.notifications','TRUNCATE,TRIGGER')
     or exists(select 1 from pg_policy where polrelid='public.notifications'::regclass
       and polcmd in ('r','*') and polname <> 'notifications_self') then
    raise exception 'Unexpected inherited notification privileges; review role memberships before deployment';
  end if;
end $$;

create function private.phase14_deliver(p_recipient uuid,p_actor uuid,p_kind text,p_entity uuid,p_key text,p_payload jsonb default '{}')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_recipient is null or p_recipient = p_actor then return; end if;
  insert into public.notifications(recipient_id,kind,entity_id,event_key,payload)
    values(p_recipient,p_kind,p_entity,p_key,p_payload)
    on conflict (recipient_id,event_key) where event_key is not null do nothing;
end $$;

-- The admin RPC retains the full reason in its protected audit record only.
create function private.phase14_sanitize_admin_notification() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.kind = 'admin_case_update' then
    new.payload := jsonb_build_object(
      'case_type',case when new.payload->>'case_type' in ('verification','report') then new.payload->>'case_type' end,
      'decision',case when new.payload->>'decision' in ('approve','reject','resolve','dismiss') then new.payload->>'decision' end);
  end if;
  return new;
end $$;
create trigger phase14_sanitize_admin_notification before insert on public.notifications
for each row execute function private.phase14_sanitize_admin_notification();

-- Earlier admin notifications copied the decision reason. The case and audit
-- records retain it. The exclusive table lock and this single DO statement
-- prevent concurrent writes while the immutable-fields trigger is suspended.
do $$
begin
  if not exists(select 1 from pg_trigger where tgrelid='public.notifications'::regclass
    and tgname='guard_immutable' and tgenabled='O') then
    raise exception 'Expected enabled notification immutability guard';
  end if;
  alter table public.notifications disable trigger guard_immutable;
  update public.notifications set payload=jsonb_build_object(
    'case_type',case when payload->>'case_type' in ('verification','report') then payload->>'case_type' end,
    'decision',case when payload->>'decision' in ('approve','reject','resolve','dismiss') then payload->>'decision' end)
    where kind='admin_case_update' and payload is distinct from jsonb_build_object(
      'case_type',case when payload->>'case_type' in ('verification','report') then payload->>'case_type' end,
      'decision',case when payload->>'decision' in ('approve','reject','resolve','dismiss') then payload->>'decision' end);
  alter table public.notifications enable trigger guard_immutable;
end $$;

create function private.phase14_workflow_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_recipient uuid;
  v_actor uuid := auth.uid();
  v_kind text;
  v_entity uuid;
  v_key text;
  v_status text;
begin
  if tg_table_name = 'connections' then
    if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;
    v_entity := new.id; v_status := new.status;
    if new.status = 'pending' then v_recipient := new.recipient_id; v_kind := 'connection_request';
    elsif new.status in ('accepted','declined') then v_recipient := new.requester_id; v_kind := 'connection_' || new.status;
    else return new; end if;
  elsif tg_table_name = 'bookings' then
    if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;
    v_entity := new.id; v_status := new.status;
    if new.status = 'requested' then
      select mentor_id into v_recipient from public.mentor_slots where id = new.slot_id;
    elsif new.status = 'cancelled' and v_actor = new.requester_id then
      select mentor_id into v_recipient from public.mentor_slots where id = new.slot_id;
    else v_recipient := new.requester_id; end if;
    v_kind := 'booking_' || new.status;
  elsif tg_table_name = 'applications' then
    if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;
    v_entity := new.id; v_status := new.status;
    if tg_op = 'INSERT' or new.status = 'withdrawn' then
      select s.owner_id into v_recipient from public.jobs j join public.startups s on s.id=j.startup_id where j.id=new.job_id;
    else v_recipient := new.talent_id; end if;
    v_kind := 'application_' || new.status;
  elsif tg_table_name = 'document_access' then
    if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;
    v_entity := new.document_id; v_status := new.status;
    if tg_op = 'INSERT' or new.status = 'pending' then select owner_id into v_recipient from public.documents where id=new.document_id;
    else v_recipient := new.requester_id; end if;
    v_kind := 'pitch_deck_' || new.status;
  elsif tg_table_name = 'messages' then
    select case when c.requester_id=new.sender_id then c.recipient_id else c.requester_id end
      into v_recipient from public.conversations t join public.connections c on c.id=t.connection_id
      where t.id=new.conversation_id and c.status='accepted'
        and new.sender_id in (c.requester_id,c.recipient_id);
    perform private.phase14_deliver(v_recipient,new.sender_id,'message_received',new.conversation_id,'message:' || new.id::text);
    return new;
  else raise exception 'Unexpected notification source'; end if;

  -- Transitions are guarded by the source workflow. Repeated no-op updates do not deliver.
  v_key := tg_table_name || ':' || v_entity::text || ':' || tg_op || ':' || coalesce(v_status,'') || ':' || txid_current()::text;
  if tg_table_name = 'document_access' then
    v_key := v_key || ':' || new.requester_id::text;
  end if;
  perform private.phase14_deliver(v_recipient,v_actor,v_kind,v_entity,v_key);
  return new;
end $$;

create trigger phase14_connections after insert or update of status on public.connections for each row execute function private.phase14_workflow_notification();
create trigger phase14_bookings after insert or update of status on public.bookings for each row execute function private.phase14_workflow_notification();
create trigger phase14_applications after insert or update of status on public.applications for each row execute function private.phase14_workflow_notification();
create trigger phase14_document_access after insert or update of status on public.document_access for each row execute function private.phase14_workflow_notification();
create trigger phase14_messages after insert on public.messages for each row execute function private.phase14_workflow_notification();

revoke all on function private.phase14_deliver(uuid,uuid,text,uuid,text,jsonb) from public,anon,authenticated;
revoke all on function private.phase14_sanitize_admin_notification() from public,anon,authenticated;
revoke all on function private.phase14_workflow_notification() from public,anon,authenticated;
alter function private.phase14_deliver(uuid,uuid,text,uuid,text,jsonb) owner to postgres;
alter function private.phase14_sanitize_admin_notification() owner to postgres;
alter function private.phase14_workflow_notification() owner to postgres;

create function public.mark_notification_read(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Authentication required' using errcode='42501'; end if;
  update public.notifications set read_at=now() where id=p_id and recipient_id=v_user and read_at is null;
  return found;
end $$;
create function public.mark_all_notifications_read() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_count integer;
begin
  if v_user is null then raise exception 'Authentication required' using errcode='42501'; end if;
  update public.notifications set read_at=now() where recipient_id=v_user and read_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function public.mark_notification_read(uuid), public.mark_all_notifications_read() from public,anon;
grant execute on function public.mark_notification_read(uuid), public.mark_all_notifications_read() to authenticated;
alter function public.mark_notification_read(uuid) owner to postgres;
alter function public.mark_all_notifications_read() owner to postgres;

-- Private Broadcast carries only an invalidation signal. Postgres Changes
-- DELETE events do not enforce RLS, so notifications are not published.
create policy phase14_notification_broadcast_read on realtime.messages
  for select to authenticated using (
    extension='broadcast' and (select auth.uid()) is not null
    and topic=(select realtime.topic())
    and (select realtime.topic())='ventureos:notifications:' || (select auth.uid())::text
  );
-- Existing permissive policies must not grant access to another user's topic.
create policy phase14_notification_topic_guard on realtime.messages as restrictive
  for select to anon,authenticated using (
    coalesce(topic,'') not like 'ventureos:notifications:%'
    or (topic=(select realtime.topic()) and extension='broadcast' and (select auth.uid()) is not null
      and (select realtime.topic())='ventureos:notifications:' || (select auth.uid())::text)
  );
create policy phase14_notification_topic_no_client_send on realtime.messages as restrictive
  for insert to anon,authenticated with check (
    coalesce(topic,'') not like 'ventureos:notifications:%'
    and coalesce((select realtime.topic()),'') not like 'ventureos:notifications:%'
  );

create function private.phase14_notification_signal() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_recipient uuid;
begin
  if tg_op='INSERT' then
    perform realtime.send('{}'::jsonb,'changed','ventureos:notifications:' || new.recipient_id::text,true);
  else
    for v_recipient in select distinct recipient_id from phase14_updated loop
      perform realtime.send('{}'::jsonb,'changed','ventureos:notifications:' || v_recipient::text,true);
    end loop;
  end if;
  return null;
end $$;
create trigger phase14_notification_insert_signal after insert on public.notifications
  for each row execute function private.phase14_notification_signal();
create trigger phase14_notification_update_signal after update on public.notifications
  referencing new table as phase14_updated for each statement execute function private.phase14_notification_signal();
revoke all on function private.phase14_notification_signal() from public,anon,authenticated;
alter function private.phase14_notification_signal() owner to postgres;

do $$
begin
  if not (select relrowsecurity from pg_class where oid='public.notifications'::regclass)
     or has_function_privilege('anon','public.mark_notification_read(uuid)','EXECUTE')
     or has_function_privilege('anon','public.mark_all_notifications_read()','EXECUTE')
     or has_function_privilege('authenticated','private.phase14_deliver(uuid,uuid,text,uuid,text,jsonb)','EXECUTE')
     or has_function_privilege('anon','private.phase14_deliver(uuid,uuid,text,uuid,text,jsonb)','EXECUTE')
     or has_function_privilege('authenticated','private.phase14_workflow_notification()','EXECUTE') then
    raise exception 'Unexpected effective notification function privileges or disabled RLS';
  end if;
  if not (select relrowsecurity from pg_class where oid='realtime.messages'::regclass)
     or to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null
     or exists(select 1 from pg_publication_tables where pubname='supabase_realtime'
       and schemaname='public' and tablename='notifications') then
    raise exception 'Private Realtime authorization required and notifications must not use Postgres Changes';
  end if;
end $$;
