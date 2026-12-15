-- Phase 13: secure one-to-one messaging on accepted connections.
-- Client roles may read only their memberships and may not forge membership.

alter table public.conversation_members
  add column if not exists last_read_at timestamptz;

create index if not exists messages_conversation_page
  on public.messages(conversation_id, created_at desc, id desc);
create index if not exists conversation_members_unread
  on public.conversation_members(user_id, conversation_id, last_read_at);

revoke all on public.conversations, public.conversation_members, public.messages
  from public, anon;
revoke insert, update, delete on public.conversations,
  public.conversation_members, public.messages from authenticated;
grant select on public.conversations, public.conversation_members, public.messages
  to authenticated;
grant insert (conversation_id, sender_id, body, client_key)
  on public.messages to authenticated;

-- Recheck eligibility on every read/send, so an old conversation does not
-- survive a connection revocation, role change, incomplete profile, or
-- unconfirmed account. The function is fixed-search-path and returns only a
-- boolean for the caller's own authenticated identity.
create or replace function private.can_access_conversation(p_conversation_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.conversations c
    join public.connections x on x.id=c.connection_id and x.status='accepted'
    join public.conversation_members actor_member
      on actor_member.conversation_id=c.id and actor_member.user_id=(select auth.uid())
    where c.id=p_conversation_id
      and (x.requester_id=(select auth.uid()) or x.recipient_id=(select auth.uid()))
      and exists(select 1 from public.profiles p where p.user_id=x.requester_id
        and p.onboarding_status='complete' and p.role in ('founder','investor','mentor','talent'))
      and exists(select 1 from public.profiles p where p.user_id=x.recipient_id
        and p.onboarding_status='complete' and p.role in ('founder','investor','mentor','talent'))
      and exists(select 1 from auth.users u where u.id=x.requester_id and u.email_confirmed_at is not null)
      and exists(select 1 from auth.users u where u.id=x.recipient_id and u.email_confirmed_at is not null)
      and (select count(distinct cm.user_id) from public.conversation_members cm
        where cm.conversation_id=c.id and cm.user_id in (x.requester_id,x.recipient_id))=2
  )
$$;
revoke all on function private.can_access_conversation(uuid) from public, anon;
grant execute on function private.can_access_conversation(uuid) to authenticated;
alter function private.can_access_conversation(uuid) owner to postgres;

create table if not exists public.message_read_receipts (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  read_at timestamptz not null default clock_timestamp(),
  primary key(message_id,user_id)
);
alter table public.message_read_receipts enable row level security;
revoke all on public.message_read_receipts from public, anon, authenticated;
grant select on public.message_read_receipts to authenticated;
drop policy if exists message_read_receipts_owner_read on public.message_read_receipts;
create policy message_read_receipts_owner_read on public.message_read_receipts for select to authenticated
  using (user_id=(select auth.uid()) and exists (
    select 1 from public.messages m where m.id=message_id
      and private.can_access_conversation(m.conversation_id)
  ));

drop policy if exists conversations_read on public.conversations;
create policy conversations_read on public.conversations for select to authenticated
  using (private.can_access_conversation(id));
drop policy if exists conversation_members_read on public.conversation_members;
create policy conversation_members_read on public.conversation_members for select to authenticated
  using (user_id=(select auth.uid()) and private.can_access_conversation(conversation_id));
drop policy if exists messages_read on public.messages;
create policy messages_read on public.messages for select to authenticated
  using (private.can_access_conversation(conversation_id));
drop policy if exists messages_send on public.messages;
create policy messages_send on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and client_key is not null
    and length(btrim(body)) between 1 and 10000
    and private.can_access_conversation(conversation_id)
    and exists (
      select 1 from public.conversations c
      join public.connections x on x.id = c.connection_id
      where c.id = conversation_id and x.status = 'accepted'
        and (x.requester_id = (select auth.uid()) or x.recipient_id = (select auth.uid()))
    )
  );

create or replace function public.open_connection_conversation(p_connection_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_conversation uuid; v_requester uuid; v_recipient uuid;
begin
  if v_actor is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select x.requester_id, x.recipient_id into v_requester, v_recipient
    from public.connections x
    where x.id = p_connection_id and x.status = 'accepted'
      and v_actor in (x.requester_id, x.recipient_id)
    for update;
  if not found then raise exception 'Accepted connection unavailable' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles p where p.user_id=v_requester
      and p.onboarding_status='complete' and p.role in ('founder','investor','mentor','talent'))
     or not exists (select 1 from public.profiles p where p.user_id=v_recipient
      and p.onboarding_status='complete' and p.role in ('founder','investor','mentor','talent')) then
    raise exception 'Messaging requires two onboarded platform members' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users u where u.id=v_requester and u.email_confirmed_at is not null)
     or not exists (select 1 from auth.users u where u.id=v_recipient and u.email_confirmed_at is not null) then
    raise exception 'Messaging requires confirmed accounts' using errcode = '42501';
  end if;
  select c.id into v_conversation from public.conversations c
    where c.connection_id=p_connection_id for update;
  if v_conversation is null then
    insert into public.conversations(connection_id) values (p_connection_id)
      returning id into v_conversation;
  end if;
  insert into public.conversation_members(conversation_id,user_id)
    values (v_conversation,v_requester),(v_conversation,v_recipient)
    on conflict (conversation_id,user_id) do nothing;
  return v_conversation;
end $$;
revoke all on function public.open_connection_conversation(uuid) from public, anon;
grant execute on function public.open_connection_conversation(uuid) to authenticated;
alter function public.open_connection_conversation(uuid) owner to postgres;

create or replace function public.mark_conversation_read(p_conversation_id uuid,p_message_ids uuid[])
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare v_read_at timestamptz; v_connection_id uuid; v_requester uuid; v_recipient uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if coalesce(cardinality(p_message_ids),0)<1 or cardinality(p_message_ids)>100 then
    raise exception 'Provide between 1 and 100 visible message IDs per read request' using errcode='22023';
  end if;
  select c.connection_id into v_connection_id from public.conversations c where c.id=p_conversation_id;
  if v_connection_id is null then raise exception 'Conversation membership required' using errcode='42501'; end if;
  select x.requester_id,x.recipient_id into v_requester,v_recipient from public.connections x
    where x.id=v_connection_id and x.status='accepted'
      and auth.uid() in (x.requester_id,x.recipient_id) for share;
  if not found then raise exception 'Accepted participant connection required' using errcode='42501'; end if;
  perform 1 from public.conversations c where c.id=p_conversation_id and c.connection_id=v_connection_id for update;
  if not found or not private.can_access_conversation(p_conversation_id) then
    raise exception 'Conversation membership required' using errcode='42501';
  end if;
  if exists (
    select 1 from unnest(coalesce(p_message_ids,'{}'::uuid[])) requested(id)
    left join public.messages m on m.id=requested.id and m.conversation_id=p_conversation_id
    where m.id is null
  ) then raise exception 'Read receipt message does not belong to this conversation' using errcode='42501'; end if;
  insert into public.message_read_receipts(message_id,user_id)
    select m.id,auth.uid() from public.messages m
    where m.conversation_id=p_conversation_id and m.sender_id<>auth.uid()
      and m.id=any(coalesce(p_message_ids,'{}'::uuid[]))
    on conflict(message_id,user_id) do nothing;
  update public.conversation_members cm
    set last_read_at=greatest(coalesce(cm.last_read_at,'-infinity'::timestamptz),clock_timestamp())
    where cm.conversation_id=p_conversation_id and cm.user_id=auth.uid()
    returning cm.last_read_at into v_read_at;
  if not found then raise exception 'Conversation membership required' using errcode='42501'; end if;
  return v_read_at;
end $$;
revoke all on function public.mark_conversation_read(uuid,uuid[]) from public, anon;
grant execute on function public.mark_conversation_read(uuid,uuid[]) to authenticated;
alter function public.mark_conversation_read(uuid,uuid[]) owner to postgres;

create or replace function public.unread_message_count(p_conversation_id uuid)
returns bigint language plpgsql stable security definer set search_path = '' as $$
declare v_count bigint;
begin
  if auth.uid() is null or not private.can_access_conversation(p_conversation_id) then
    raise exception 'Conversation membership required' using errcode='42501';
  end if;
  select count(*) into v_count from public.messages m
    where m.conversation_id=p_conversation_id and m.sender_id<>auth.uid()
      and not exists(select 1 from public.message_read_receipts r
        where r.message_id=m.id and r.user_id=auth.uid());
  return v_count;
end $$;
revoke all on function public.unread_message_count(uuid) from public, anon;
grant execute on function public.unread_message_count(uuid) to authenticated;
alter function public.unread_message_count(uuid) owner to postgres;

-- Serialize message insertion against connection revocation. If a send wins
-- the row lock, it commits before revocation; if revocation wins, the send
-- rechecks status after waiting and is rejected. SECURITY DEFINER is required
-- to enforce the lock while preserving table RLS for direct API operations.
create or replace function private.guard_active_conversation_message()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_connection_id uuid; v_requester uuid; v_recipient uuid;
begin
  if v_actor is null or new.sender_id is distinct from v_actor then
    raise exception 'Message sender must match the authenticated user' using errcode='42501';
  end if;
  select c.connection_id into v_connection_id
    from public.conversations c where c.id=new.conversation_id;
  if v_connection_id is null then
    raise exception 'Conversation unavailable' using errcode='42501';
  end if;
  select x.requester_id,x.recipient_id into v_requester,v_recipient
    from public.connections x
    where x.id=v_connection_id and x.status='accepted'
      and v_actor in (x.requester_id,x.recipient_id)
    for share;
  if not found then
    raise exception 'An accepted participant connection is required' using errcode='42501';
  end if;
  perform 1 from public.conversations c where c.id=new.conversation_id
    and c.connection_id=v_connection_id for share;
  if not found then raise exception 'Conversation unavailable' using errcode='42501'; end if;
  if not private.can_access_conversation(new.conversation_id) then
    raise exception 'Messaging eligibility is no longer valid' using errcode='42501';
  end if;
  -- Generate the timestamp only after obtaining the shared conversation lock.
  -- The read RPC takes an exclusive lock on the same row, so a late-committing
  -- send cannot receive a timestamp earlier than a completed read operation.
  new.created_at:=clock_timestamp();
  return new;
end $$;
revoke all on function private.guard_active_conversation_message() from public, anon, authenticated, service_role;
alter function private.guard_active_conversation_message() owner to postgres;
drop trigger if exists guard_active_conversation_message on public.messages;
create trigger guard_active_conversation_message before insert on public.messages
  for each row execute function private.guard_active_conversation_message();

create or replace function private.guard_message_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Messages are immutable' using errcode='42501';
end $$;
revoke all on function private.guard_message_update() from public, anon, authenticated, service_role;
drop trigger if exists guard_message_update on public.messages;
create trigger guard_message_update before update on public.messages
  for each row execute function private.guard_message_update();

do $$
begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime'
       and schemaname='public' and tablename='messages') then
    execute 'alter publication supabase_realtime add table public.messages';
  end if;
  if not exists(select 1 from pg_publication where pubname='supabase_realtime' and pubinsert)
     or not exists(select 1 from pg_publication_tables where pubname='supabase_realtime'
       and schemaname='public' and tablename='messages') then
    raise exception 'supabase_realtime must publish INSERTs from public.messages';
  end if;
  if not (select relrowsecurity from pg_class where oid='public.message_read_receipts'::regclass) then
    raise exception 'RLS must be enabled on message_read_receipts';
  end if;
  if exists (
    select 1 from pg_proc p
    where p.oid in (
      'private.can_access_conversation(uuid)'::regprocedure,
      'public.open_connection_conversation(uuid)'::regprocedure,
      'public.mark_conversation_read(uuid,uuid[])'::regprocedure,
      'public.unread_message_count(uuid)'::regprocedure,
      'private.guard_active_conversation_message()'::regprocedure
    ) and (pg_get_userbyid(p.proowner)<>'postgres' or not p.prosecdef
      or not coalesce(p.proconfig @> array['search_path=""'],false))
  ) then raise exception 'Security-definer messaging functions must be postgres-owned with an empty search_path'; end if;
  if has_table_privilege('anon','public.messages','SELECT')
     or has_any_column_privilege('anon','public.messages','SELECT')
     or has_table_privilege('anon','public.conversations','SELECT')
     or has_any_column_privilege('anon','public.conversations','SELECT')
     or has_table_privilege('anon','public.conversation_members','SELECT')
     or has_any_column_privilege('anon','public.conversation_members','SELECT')
     or has_table_privilege('anon','public.messages','INSERT')
     or has_table_privilege('anon','public.conversations','INSERT')
     or has_table_privilege('anon','public.conversation_members','INSERT')
     or has_any_column_privilege('anon','public.messages','INSERT')
     or has_any_column_privilege('anon','public.conversations','INSERT')
     or has_any_column_privilege('anon','public.conversation_members','INSERT')
     or has_table_privilege('anon','public.messages','UPDATE')
     or has_table_privilege('anon','public.conversations','UPDATE')
     or has_table_privilege('anon','public.conversation_members','UPDATE')
     or has_any_column_privilege('anon','public.messages','UPDATE')
     or has_any_column_privilege('anon','public.conversations','UPDATE')
     or has_any_column_privilege('anon','public.conversation_members','UPDATE')
     or has_table_privilege('anon','public.messages','DELETE')
     or has_table_privilege('anon','public.conversations','DELETE')
     or has_table_privilege('anon','public.conversation_members','DELETE')
     or has_table_privilege('authenticated','public.conversations','INSERT')
     or has_table_privilege('authenticated','public.conversation_members','INSERT')
     or has_table_privilege('authenticated','public.messages','UPDATE')
     or has_table_privilege('authenticated','public.messages','DELETE')
     or has_table_privilege('authenticated','public.conversations','UPDATE')
     or has_table_privilege('authenticated','public.conversations','DELETE')
     or has_table_privilege('authenticated','public.conversation_members','UPDATE')
     or has_table_privilege('authenticated','public.conversation_members','DELETE')
     or has_table_privilege('anon','public.message_read_receipts','SELECT')
     or has_any_column_privilege('anon','public.message_read_receipts','SELECT')
     or has_table_privilege('authenticated','public.message_read_receipts','INSERT')
     or has_table_privilege('authenticated','public.message_read_receipts','UPDATE')
     or has_table_privilege('authenticated','public.message_read_receipts','DELETE')
     or has_any_column_privilege('authenticated','public.message_read_receipts','INSERT')
     or has_any_column_privilege('authenticated','public.message_read_receipts','UPDATE')
     or has_any_column_privilege('authenticated','public.conversations','INSERT')
     or has_any_column_privilege('authenticated','public.conversations','UPDATE')
     or has_any_column_privilege('authenticated','public.conversation_members','INSERT')
     or has_any_column_privilege('authenticated','public.conversation_members','UPDATE')
     or has_any_column_privilege('authenticated','public.messages','UPDATE')
     or has_column_privilege('authenticated','public.messages','id','INSERT')
     or has_column_privilege('authenticated','public.messages','created_at','INSERT')
     or not has_function_privilege('authenticated','public.open_connection_conversation(uuid)','EXECUTE')
     or has_function_privilege('anon','public.open_connection_conversation(uuid)','EXECUTE')
     or not has_function_privilege('authenticated','public.mark_conversation_read(uuid,uuid[])','EXECUTE')
     or has_function_privilege('anon','public.mark_conversation_read(uuid,uuid[])','EXECUTE')
     or not has_function_privilege('authenticated','public.unread_message_count(uuid)','EXECUTE')
     or has_function_privilege('anon','public.unread_message_count(uuid)','EXECUTE') then
    raise exception 'Phase 13 effective privilege checks failed';
  end if;
  if not has_function_privilege('authenticated','private.can_access_conversation(uuid)','EXECUTE')
     or has_function_privilege('anon','private.can_access_conversation(uuid)','EXECUTE') then
    raise exception 'Phase 13 eligibility helper privileges are unsafe';
  end if;
end $$;
