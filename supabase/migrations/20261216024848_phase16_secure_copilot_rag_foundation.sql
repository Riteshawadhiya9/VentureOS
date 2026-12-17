-- Phase 16: private-by-default RAG and owner-scoped Copilot history.
-- This proposal is local and unapplied. Never apply without Testing approval.

create schema if not exists extensions;
create extension if not exists vector with schema extensions;

create table public.knowledge_sources (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 200),
  source_kind text not null check (source_kind in ('platform_public','public_pdf','private_document')),
  visibility text not null check (visibility in ('public','private')),
  owner_id uuid references public.profiles(user_id) on delete cascade,
  document_id uuid references public.documents(id) on delete cascade,
  source_url text,
  status text not null default 'draft' check (status in ('draft','published','revoked','deleted')),
  ingestion_status text not null default 'pending' check (ingestion_status in ('pending','processing','ready','failed')),
  source_version integer not null default 1 check (source_version > 0),
  content_sha256 text check (content_sha256 is null or content_sha256 ~ '^[a-f0-9]{64}$'),
  embedding_model text not null default 'gemini-embedding-001',
  external_processing_approved_at timestamptz,
  external_processing_approved_by uuid references public.profiles(user_id),
  created_by uuid not null references public.profiles(user_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (source_kind='private_document' and visibility='private' and owner_id is not null and document_id is not null and source_url is null)
    or (source_kind='platform_public' and visibility='public' and document_id is null)
    or (source_kind='public_pdf' and visibility='public' and document_id is null and source_url is not null)
  ),
  check (source_url is null or source_url ~* '^https://[a-z0-9.-]+([/?#]|$)'),
  check ((external_processing_approved_at is null)=(external_processing_approved_by is null)),
  unique(document_id)
);

create table public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.knowledge_sources(id) on delete cascade,
  source_version integer not null check (source_version > 0),
  chunk_index integer not null check (chunk_index >= 0),
  page_number integer check (page_number is null or page_number > 0),
  start_offset integer not null default 0 check (start_offset >= 0),
  end_offset integer not null check (end_offset >= start_offset),
  content text not null check (length(content) between 1 and 12000),
  embedding extensions.vector(768) not null,
  embedding_model text not null default 'gemini-embedding-001',
  created_at timestamptz not null default now(),
  unique(source_id,source_version,chunk_index)
);

create index knowledge_chunks_embedding_hnsw on public.knowledge_chunks using hnsw (embedding extensions.vector_cosine_ops);
create index knowledge_chunks_source_version on public.knowledge_chunks(source_id,source_version);

create table public.copilot_conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(user_id) on delete cascade,
  title text not null default 'New conversation' check (length(title) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index copilot_conversations_owner_updated on public.copilot_conversations(owner_id,updated_at desc,id desc);

create table public.copilot_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.copilot_conversations(id) on delete cascade,
  author_id uuid not null references public.profiles(user_id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null check (length(content) between 1 and 12000),
  citations jsonb not null default '[]'::jsonb check (jsonb_typeof(citations)='array' and jsonb_array_length(citations)<=8),
  request_key uuid,
  provider text,
  model text,
  input_tokens integer check (input_tokens is null or input_tokens>=0),
  output_tokens integer check (output_tokens is null or output_tokens>=0),
  latency_ms integer check (latency_ms is null or latency_ms>=0),
  created_at timestamptz not null default now(),
  unique(author_id,request_key)
);
create index copilot_messages_conversation_created on public.copilot_messages(conversation_id,created_at desc,id desc);

-- Keep provenance for every evidence chunk supplied to generation, including
-- evidence the model did not cite. This is internal metadata, not an API table.
create table private.copilot_message_evidence (
  message_id uuid not null references public.copilot_messages(id) on delete cascade,
  -- Deliberately no FK to chunks/sources: preserve tombstone provenance after
  -- source deletion/revocation cascades away the indexed vectors.
  chunk_id uuid not null,
  source_id uuid not null,
  source_version integer not null check (source_version>0),
  primary key(message_id,chunk_id)
);
alter table private.copilot_message_evidence enable row level security;
revoke all on private.copilot_message_evidence from public,anon,authenticated,service_role;

create function private.guard_knowledge_source_insert() returns trigger
language plpgsql set search_path='' as $$
begin
  if auth.uid() is not null and new.created_by<>(select auth.uid()) then raise exception 'Knowledge source actor must match the session'; end if;
  if new.external_processing_approved_at is not null or new.external_processing_approved_by is not null then
    raise exception 'Private-source consent must be recorded through the owner consent RPC';
  end if;
  return new;
end $$;
create trigger guard_knowledge_source_insert before insert on public.knowledge_sources
for each row execute function private.guard_knowledge_source_insert();
revoke all on function private.guard_knowledge_source_insert() from public,anon,authenticated;

create function private.guard_knowledge_source_lifecycle() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if row(old.source_kind,old.visibility,old.owner_id,old.document_id,old.created_by)
     is distinct from row(new.source_kind,new.visibility,new.owner_id,new.document_id,new.created_by) then
    raise exception 'Knowledge source identity is immutable';
  end if;
  if old.status in ('revoked','deleted') and new.status<>old.status then
    raise exception 'Revoked knowledge source cannot be reactivated';
  end if;
  if new.source_version<old.source_version then raise exception 'Knowledge source version cannot move backwards'; end if;
  if new.status='revoked' and old.status<>'revoked' then
    delete from public.knowledge_chunks where source_id=old.id;
  end if;
  return new;
end $$;
create trigger guard_knowledge_source_lifecycle before update on public.knowledge_sources
for each row execute function private.guard_knowledge_source_lifecycle();
revoke all on function private.guard_knowledge_source_lifecycle() from public,anon,authenticated,service_role;

create table private.copilot_request_quotas (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  minute_window timestamptz not null,
  minute_count integer not null default 0 check (minute_count>=0),
  utc_day date not null,
  daily_count integer not null default 0 check (daily_count>=0)
);
alter table private.copilot_request_quotas enable row level security;
revoke all on private.copilot_request_quotas from public,anon,authenticated,service_role;

create or replace function public.consume_copilot_quota()
returns boolean language plpgsql security definer set search_path='' as $$
declare v_user uuid := (select auth.uid()); v_minute timestamptz := date_trunc('minute',now()); v_day date := (now() at time zone 'UTC')::date; v_minute_count integer; v_daily_count integer;
begin
  if v_user is null or not exists(select 1 from public.profiles where user_id=v_user and onboarding_status='complete')
     or not exists(select 1 from auth.users where id=v_user and email_confirmed_at is not null) then return false; end if;
  insert into private.copilot_request_quotas(user_id,minute_window,minute_count,utc_day,daily_count)
    values(v_user,v_minute,0,v_day,0)
    on conflict(user_id) do update set
      minute_count=case when private.copilot_request_quotas.minute_window=v_minute then private.copilot_request_quotas.minute_count else 0 end,
      minute_window=v_minute,
      daily_count=case when private.copilot_request_quotas.utc_day=v_day then private.copilot_request_quotas.daily_count else 0 end,
      utc_day=v_day;
  select minute_count,daily_count into v_minute_count,v_daily_count from private.copilot_request_quotas where user_id=v_user for update;
  if v_minute_count>=5 or v_daily_count>=40 then return false; end if;
  update private.copilot_request_quotas set minute_count=minute_count+1,daily_count=daily_count+1 where user_id=v_user;
  return true;
end $$;
revoke all on function public.consume_copilot_quota() from public,anon;
grant execute on function public.consume_copilot_quota() to authenticated;

create function private.enforce_copilot_message_quota() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.role='user' and new.author_id is distinct from (select auth.uid()) then
    raise exception 'Copilot message author must match the session' using errcode='42501';
  end if;
  if new.role='user' and not public.consume_copilot_quota() then
    raise exception 'Copilot message quota exceeded or caller is unavailable';
  end if;
  return new;
end $$;
create trigger enforce_copilot_message_quota before insert on public.copilot_messages
for each row execute function private.enforce_copilot_message_quota();
revoke all on function private.enforce_copilot_message_quota() from public,anon,authenticated,service_role;

alter table public.knowledge_sources enable row level security;
alter table public.knowledge_chunks enable row level security;
alter table public.copilot_conversations enable row level security;
alter table public.copilot_messages enable row level security;
revoke all on public.knowledge_sources,public.knowledge_chunks,public.copilot_conversations,public.copilot_messages from public,anon,authenticated,service_role;
grant select on public.knowledge_sources,public.copilot_conversations,public.copilot_messages to authenticated;
grant insert,update on public.copilot_conversations to authenticated;
grant insert(conversation_id,author_id,role,content,citations,request_key) on public.copilot_messages to authenticated;
grant insert,update,delete on public.knowledge_sources to authenticated;

create or replace function private.can_access_knowledge_source_for(p_user_id uuid,p_source_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select coalesce(p_user_id is not null and exists (
    select 1 from public.knowledge_sources k
    join public.profiles p on p.user_id=p_user_id and p.onboarding_status='complete'
    join auth.users u on u.id=p.user_id and u.email_confirmed_at is not null
    where k.id=p_source_id and k.ingestion_status='ready'
      and ((k.visibility='public' and k.status='published') or (
        k.visibility='private' and k.status='published'
        and exists (select 1 from public.documents d where d.id=k.document_id and d.owner_id=k.owner_id and d.status='active'
          and ((d.kind='pitch_deck' and ((d.owner_id=p_user_id and p.role='founder'
                and exists(select 1 from public.startups s where s.id=d.startup_id and s.owner_id=d.owner_id)) or
            (p.role='investor' and exists(select 1 from public.startups s where s.id=d.startup_id and s.owner_id=d.owner_id and s.status='published')
             and exists(select 1 from public.document_access a where a.document_id=d.id and a.requester_id=p_user_id and a.status='approved' and a.expires_at>now())))
          or (d.kind='resume' and ((d.owner_id=p_user_id and p.role='talent') or
            (p.role='founder' and exists(select 1 from public.applications a join public.jobs j on j.id=a.job_id join public.startups s on s.id=j.startup_id where a.resume_document_id=d.id and a.status<>'withdrawn' and s.owner_id=p_user_id))))))
      ))
  )),false)
$$;
revoke all on function private.can_access_knowledge_source_for(uuid,uuid) from public,anon,authenticated,service_role;

create or replace function private.can_access_knowledge_source(p_source_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select private.can_access_knowledge_source_for((select auth.uid()),p_source_id)
$$;
revoke all on function private.can_access_knowledge_source(uuid) from public,anon;
grant execute on function private.can_access_knowledge_source(uuid) to authenticated;

create or replace function public.copilot_set_private_source_consent(p_source_id uuid,p_approved boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null or p_source_id is null then raise exception 'Source unavailable'; end if;
  update public.knowledge_sources k
    set external_processing_approved_at=case when p_approved then now() else null end,
        external_processing_approved_by=case when p_approved then v_uid else null end,
        updated_at=now()
  where k.id=p_source_id and k.visibility='private' and k.status<>'revoked' and k.owner_id=v_uid
    and exists(select 1 from public.documents d where d.id=k.document_id and d.owner_id=v_uid and d.status='active');
  if not found then raise exception 'Source unavailable'; end if;
  return true;
end $$;
revoke all on function public.copilot_set_private_source_consent(uuid,boolean) from public,anon;
grant execute on function public.copilot_set_private_source_consent(uuid,boolean) to authenticated;

create or replace function public.copilot_revoke_private_source(p_source_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'Source unavailable'; end if;
  update public.knowledge_sources set status='revoked',ingestion_status='pending',
    external_processing_approved_at=null,external_processing_approved_by=null,updated_at=now()
    where id=p_source_id and source_kind='private_document' and owner_id=v_uid;
  if not found then raise exception 'Source unavailable'; end if;
  delete from public.knowledge_chunks where source_id=p_source_id;
  return true;
end $$;
revoke all on function public.copilot_revoke_private_source(uuid) from public,anon;
grant execute on function public.copilot_revoke_private_source(uuid) to authenticated;

create or replace function public.replace_knowledge_source_index(
  p_source_id uuid,p_expected_version integer,p_sha256 text,p_chunks jsonb
) returns integer language plpgsql security definer set search_path='' as $$
declare v_source public.knowledge_sources%rowtype; v_new_version integer;
begin
  if coalesce(auth.role(),'')<>'service_role' then raise exception 'Server-only ingestion operation'; end if;
  if p_expected_version<1 or p_sha256 !~ '^[a-f0-9]{64}$' or jsonb_typeof(p_chunks)<>'array'
     or jsonb_array_length(p_chunks)<1 or jsonb_array_length(p_chunks)>300 then raise exception 'Invalid index payload'; end if;
  select * into v_source from public.knowledge_sources where id=p_source_id for update;
  if not found or v_source.status in ('revoked','deleted') then raise exception 'Source unavailable'; end if;
  if v_source.source_version<>p_expected_version then raise exception 'Source version changed; retry ingestion'; end if;
  if v_source.visibility='private' and (v_source.external_processing_approved_at is null or v_source.external_processing_approved_by<>v_source.owner_id) then
    raise exception 'Private source owner approval is required';
  end if;
  if exists(select 1 from jsonb_to_recordset(p_chunks) as c(chunk_index integer,page_number integer,start_offset integer,end_offset integer,content text,embedding real[])
    where c.chunk_index<0 or c.page_number<1 or c.start_offset<0 or c.end_offset<c.start_offset
      or length(c.content) not between 1 and 12000 or cardinality(c.embedding)<>768) then
    raise exception 'Invalid chunk data';
  end if;
  v_new_version:=v_source.source_version+1;
  delete from public.knowledge_chunks where source_id=p_source_id;
  insert into public.knowledge_chunks(source_id,source_version,chunk_index,page_number,start_offset,end_offset,content,embedding,embedding_model)
    select p_source_id,v_new_version,c.chunk_index,c.page_number,c.start_offset,c.end_offset,c.content,c.embedding::extensions.vector(768),'gemini-embedding-001'
    from jsonb_to_recordset(p_chunks) as c(chunk_index integer,page_number integer,start_offset integer,end_offset integer,content text,embedding real[]);
  update public.knowledge_sources set source_version=v_new_version,content_sha256=p_sha256,
    embedding_model='gemini-embedding-001',ingestion_status='ready',status='published',updated_at=now()
    where id=p_source_id;
  return v_new_version;
end $$;
revoke all on function public.replace_knowledge_source_index(uuid,integer,text,jsonb) from public,anon,authenticated;
grant execute on function public.replace_knowledge_source_index(uuid,integer,text,jsonb) to service_role;

-- Do not expose auth.users to API roles for confirmation checks.
create function private.is_copilot_member() returns boolean
language sql stable security definer set search_path='' as $func$
  select exists(select 1 from public.profiles p join auth.users u on u.id=p.user_id
    where p.user_id=(select auth.uid()) and p.onboarding_status='complete' and u.email_confirmed_at is not null)
$func$;
revoke all on function private.is_copilot_member() from public,anon;
grant execute on function private.is_copilot_member() to authenticated;

create policy knowledge_sources_read_authorized on public.knowledge_sources for select to authenticated
using (private.can_access_knowledge_source(id) or private.is_admin());
create policy knowledge_sources_private_owner_read on public.knowledge_sources for select to authenticated
using (source_kind='private_document' and owner_id=(select auth.uid()));
create policy knowledge_sources_private_owner_insert on public.knowledge_sources for insert to authenticated
with check (source_kind='private_document' and visibility='private' and owner_id=(select auth.uid()) and created_by=(select auth.uid())
  and status='draft' and ingestion_status='pending' and external_processing_approved_at is null and external_processing_approved_by is null
  and (select private.is_copilot_member())
  and exists(select 1 from public.documents d where d.id=document_id and d.owner_id=(select auth.uid()) and d.status='active'
    and ((d.kind='pitch_deck' and exists(select 1 from public.profiles p where p.user_id=(select auth.uid()) and p.role='founder'))
      or (d.kind='resume' and exists(select 1 from public.profiles p where p.user_id=(select auth.uid()) and p.role='talent')))));
create policy knowledge_sources_admin_manage on public.knowledge_sources for all to authenticated
using (private.is_admin()) with check (private.is_admin());
create function private.guard_knowledge_source_consent() returns trigger language plpgsql set search_path='' as $$
begin
  if row(old.external_processing_approved_at,old.external_processing_approved_by)
     is distinct from row(new.external_processing_approved_at,new.external_processing_approved_by)
     and current_user not in ('postgres','supabase_admin') then
    raise exception 'Private source consent must use the owner consent RPC';
  end if;
  return new;
end $$;
create trigger guard_knowledge_source_consent before update on public.knowledge_sources
for each row execute function private.guard_knowledge_source_consent();
revoke all on function private.guard_knowledge_source_consent() from public,anon,authenticated,service_role;
create policy copilot_conversations_owner_read on public.copilot_conversations for select to authenticated
using (owner_id=(select auth.uid()));
create policy copilot_conversations_owner_insert on public.copilot_conversations for insert to authenticated
with check (owner_id=(select auth.uid()) and (select private.is_copilot_member()));
create policy copilot_conversations_owner_update on public.copilot_conversations for update to authenticated
using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create or replace function private.can_read_copilot_message(p_message_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(
    select 1 from public.copilot_messages m
    join public.copilot_conversations c on c.id=m.conversation_id
    where m.id=p_message_id and c.owner_id=(select auth.uid())
      and not exists(
        select 1 from jsonb_array_elements(m.citations) citation
        where coalesce(citation->>'chunkId','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          or not exists(
            select 1 from public.knowledge_chunks ch join public.knowledge_sources k on k.id=ch.source_id
            where ch.id=(citation->>'chunkId')::uuid and ch.source_version=k.source_version
              and exists(select 1 from private.copilot_message_evidence e where e.message_id=m.id and e.chunk_id=ch.id and e.source_id=k.id and e.source_version=ch.source_version)
              and private.can_access_knowledge_source(k.id)
          )
      )
      and not exists(
        select 1 from private.copilot_message_evidence e
        where e.message_id=m.id and not exists(
          select 1 from public.knowledge_chunks ch join public.knowledge_sources k on k.id=ch.source_id
          where ch.id=e.chunk_id and k.id=e.source_id and ch.source_version=e.source_version
            and ch.source_version=k.source_version and private.can_access_knowledge_source(k.id)
        )
      )
  )
$$;
revoke all on function private.can_read_copilot_message(uuid) from public,anon;
grant execute on function private.can_read_copilot_message(uuid) to authenticated;

create policy copilot_messages_owner_read on public.copilot_messages for select to authenticated
using (private.can_read_copilot_message(id));
create policy copilot_user_message_insert on public.copilot_messages for insert to authenticated
with check (role='user' and author_id=(select auth.uid()) and provider is null and model is null and citations='[]'::jsonb and exists(select 1 from public.copilot_conversations c where c.id=conversation_id and c.owner_id=(select auth.uid())));

create or replace function public.copilot_retrieve(p_embedding real[],p_limit integer default 6)
returns table(chunk_id uuid,source_id uuid,source_title text,source_version integer,page_number integer,content text,visibility text,external_processing_approved boolean,source_url text,source_document_id uuid,source_kind text,document_kind text,similarity real)
language plpgsql stable security definer set search_path='' as $$
begin
  if coalesce(cardinality(p_embedding),0)<>768 or coalesce(array_ndims(p_embedding),0)<>1 then return; end if;
  return query
  select c.id,k.id,k.title,c.source_version,c.page_number,c.content,k.visibility,
    (k.visibility='public' or k.external_processing_approved_at is not null and k.external_processing_approved_by=k.owner_id),
    k.source_url,k.document_id,k.source_kind,d.kind,
    (1-(c.embedding OPERATOR(extensions.<=>) (p_embedding::extensions.vector(768))))::real
  from public.knowledge_chunks c join public.knowledge_sources k on k.id=c.source_id
  left join public.documents d on d.id=k.document_id
  where (select auth.uid()) is not null and cardinality(p_embedding)=768 and private.can_access_knowledge_source(k.id)
    and c.source_version=k.source_version and c.embedding_model=k.embedding_model
  order by c.embedding OPERATOR(extensions.<=>) (p_embedding::extensions.vector(768)),c.id
  limit least(greatest(coalesce(p_limit,6),1),8);
end
$$;
revoke all on function public.copilot_retrieve(real[],integer) from public,anon;
grant execute on function public.copilot_retrieve(real[],integer) to authenticated;

-- Only the trusted server service-role JWT can save model output. This function
-- intentionally does not rely on current_user inside SECURITY DEFINER.
create or replace function public.copilot_store_answer(
  p_conversation_id uuid,p_owner_id uuid,p_content text,p_citations jsonb,p_evidence jsonb,p_provider text,p_model text,
  p_input_tokens integer,p_output_tokens integer,p_latency_ms integer
) returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_owner uuid;
begin
  if coalesce(auth.role(),'')<>'service_role' then raise exception 'Server-only Copilot operation'; end if;
  if p_owner_id is null or length(p_content) not between 1 and 12000 or p_citations is null or p_evidence is null
     or jsonb_typeof(p_citations)<>'array' or jsonb_array_length(p_citations)>8
     or jsonb_typeof(p_evidence)<>'array' or jsonb_array_length(p_evidence)>8
     or p_provider not in ('gemini','groq','openrouter','local-abstention') then
    raise exception 'Invalid Copilot response';
  end if;
  select c.owner_id into v_owner from public.copilot_conversations c
    where c.id=p_conversation_id and c.owner_id=p_owner_id for update;
  if v_owner is null then raise exception 'Conversation unavailable'; end if;
  if exists(
    select 1 from jsonb_array_elements(p_citations) citation
    where coalesce(citation->>'chunkId','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or coalesce(citation->>'sourceId','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or coalesce(citation->>'version','') !~ '^[1-9][0-9]*$'
      or not exists(
        select 1 from public.knowledge_chunks ch join public.knowledge_sources k on k.id=ch.source_id
        where ch.id=(citation->>'chunkId')::uuid and k.id=(citation->>'sourceId')::uuid
          and ch.source_version=k.source_version and ch.source_version=(citation->>'version')::integer
          and private.can_access_knowledge_source_for(p_owner_id,k.id)
          and (k.visibility='public' or (k.external_processing_approved_at is not null and k.external_processing_approved_by=k.owner_id))
      )
  ) then raise exception 'Citation source access changed or is invalid'; end if;
  if exists(
    select 1 from jsonb_array_elements(p_evidence) evidence
    where coalesce(evidence->>'chunkId','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or coalesce(evidence->>'sourceId','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or coalesce(evidence->>'version','') !~ '^[1-9][0-9]*$'
      or not exists(
        select 1 from public.knowledge_chunks ch join public.knowledge_sources k on k.id=ch.source_id
        where ch.id=(evidence->>'chunkId')::uuid and k.id=(evidence->>'sourceId')::uuid
          and ch.source_version=k.source_version and ch.source_version=(evidence->>'version')::integer
          and private.can_access_knowledge_source_for(p_owner_id,k.id)
          and (k.visibility='public' or (k.external_processing_approved_at is not null and k.external_processing_approved_by=k.owner_id))
      )
  ) then raise exception 'Evidence access changed or is invalid'; end if;
  if exists(
    select 1 from jsonb_array_elements(p_citations) citation
    where not exists(select 1 from jsonb_array_elements(p_evidence) evidence where evidence->>'chunkId'=citation->>'chunkId')
  ) then raise exception 'Citations must refer to evidence supplied to generation'; end if;
  insert into public.copilot_messages(conversation_id,author_id,role,content,citations,provider,model,input_tokens,output_tokens,latency_ms)
    values(p_conversation_id,p_owner_id,'assistant',p_content,p_citations,p_provider,p_model,p_input_tokens,p_output_tokens,p_latency_ms)
    returning id into v_id;
  if v_id is null then raise exception 'Conversation unavailable'; end if;
  insert into private.copilot_message_evidence(message_id,chunk_id,source_id,source_version)
    select v_id,(evidence->>'chunkId')::uuid,(evidence->>'sourceId')::uuid,(evidence->>'version')::integer
    from jsonb_array_elements(p_evidence) evidence;
  update public.copilot_conversations set updated_at=now() where id=p_conversation_id;
  return v_id;
end $$;
revoke all on function public.copilot_store_answer(uuid,uuid,text,jsonb,jsonb,text,text,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.copilot_store_answer(uuid,uuid,text,jsonb,jsonb,text,text,integer,integer,integer) to service_role;
