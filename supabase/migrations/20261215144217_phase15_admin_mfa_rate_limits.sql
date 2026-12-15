-- Admin access requires an operator-approved, currently verified TOTP factor.
-- Existing Admins remain locked out until the operator activates their factor.
do $$ declare r text; begin
  if (select pg_get_userbyid(proowner) from pg_proc where oid='private.is_admin()'::regprocedure)
       not in ('postgres','supabase_admin')
     or (select pg_get_userbyid(proowner) from pg_proc where oid='private.provision_admin(uuid)'::regprocedure)
       not in ('postgres','supabase_admin') then
    raise exception 'Admin control functions must have a trusted operator owner';
  end if;
  foreach r in array array['postgres','supabase_admin'] loop
    if not has_schema_privilege(r,'auth','USAGE')
       or not has_table_privilege(r,'auth.mfa_factors','SELECT')
       or not has_column_privilege(r,'auth.sessions','id','SELECT')
       or not has_column_privilege(r,'auth.sessions','user_id','SELECT')
       or not has_column_privilege(r,'auth.sessions','factor_id','SELECT')
       or not has_column_privilege(r,'auth.sessions','aal','SELECT')
       or not has_column_privilege(r,'auth.sessions','not_after','SELECT')
       or not has_column_privilege(r,'public.profiles','user_id','SELECT')
       or not has_column_privilege(r,'public.profiles','role','UPDATE') then
      raise exception 'Trusted operator % lacks required MFA or profile privileges',r;
    end if;
  end loop;
end $$;
create table private.admin_mfa_factors (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  factor_id uuid not null unique
);
alter table private.admin_mfa_factors enable row level security;
revoke all on private.admin_mfa_factors from public,anon,authenticated,service_role;
grant select,insert,update,delete on private.admin_mfa_factors to postgres,supabase_admin;
grant usage on schema private to supabase_admin;

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()->>'aal') = 'aal2',false)
    and exists (
      select 1 from public.profiles p
      join private.admin_mfa_factors a on a.user_id=p.user_id
      join auth.mfa_factors f on f.id=a.factor_id and f.user_id=p.user_id
      join auth.sessions s on s.user_id=p.user_id and s.factor_id=f.id
        and s.id::text=(select auth.jwt()->>'session_id') and s.aal::text='aal2'
        and (s.not_after is null or s.not_after>now())
      where p.user_id=(select auth.uid()) and p.role='admin'
        and f.factor_type::text='totp' and f.status::text='verified'
        and not exists(select 1 from auth.mfa_factors other
          where other.user_id=p.user_id and other.status::text='verified' and other.id<>f.id)
    )
$$;

-- Only a trusted operator can activate or provision an Admin after enrollment.
create or replace function private.provision_admin(p_user uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare factor uuid;
begin
  if current_user not in ('postgres','supabase_admin') then
    raise exception 'Trusted database operator required' using errcode='42501';
  end if;
  select id into factor from auth.mfa_factors
    where user_id=p_user and status::text='verified' and factor_type::text='totp';
  if factor is null or (select count(*) from auth.mfa_factors
      where user_id=p_user and status::text='verified') <> 1 then
    raise exception 'Exactly one verified TOTP factor is required' using errcode='42501';
  end if;
  update public.profiles set role='admin' where user_id=p_user;
  if not found then raise exception 'Profile not found'; end if;
  insert into private.admin_mfa_factors(user_id,factor_id) values(p_user,factor)
    on conflict(user_id) do update set factor_id=excluded.factor_id;
end $$;
revoke all on function private.provision_admin(uuid) from public,anon,authenticated,service_role;
grant execute on function private.provision_admin(uuid) to postgres,supabase_admin;

create function public.admin_access_status() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin()
$$;
revoke all on function public.admin_access_status() from public,anon;
grant execute on function public.admin_access_status() to authenticated;

-- One row per user and operation. The upsert serializes concurrent requests.
create table private.phase15_rate_limits (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  operation text not null,
  window_start timestamptz not null,
  hits integer not null check(hits>0),
  primary key(user_id,operation)
);
alter table private.phase15_rate_limits enable row level security;
revoke all on private.phase15_rate_limits from public,anon,authenticated,service_role;
create function private.phase15_take_quota(p_user uuid,p_operation text,p_limit integer)
returns void language plpgsql security definer set search_path = '' as $$
declare t timestamptz := clock_timestamp(); accepted integer;
begin
  if p_user is null or p_limit<1 then raise exception 'Invalid rate limit'; end if;
  insert into private.phase15_rate_limits as q(user_id,operation,window_start,hits)
    values(p_user,p_operation,t,1)
  on conflict(user_id,operation) do update set
    window_start=case when q.window_start<=t-interval '1 minute' then t else q.window_start end,
    hits=case when q.window_start<=t-interval '1 minute' then 1 else q.hits+1 end
  where q.window_start<=t-interval '1 minute' or q.hits<p_limit
  returning hits into accepted;
  if accepted is null then raise exception 'Rate limit exceeded; retry in one minute' using errcode='P0001'; end if;
end $$;
create function private.phase15_message_quota() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.phase15_take_quota(new.sender_id,'message',60);
  return new;
end $$;
create trigger phase15_message_rate_limit before insert on public.messages
  for each row execute function private.phase15_message_quota();
revoke all on function private.phase15_take_quota(uuid,text,integer),
  private.phase15_message_quota() from public,anon,authenticated,service_role;

-- Only the trusted server can upload. A permanent path record prevents reuse
-- after failures or deletion. No upload token is issued to the browser.
create table private.phase15_upload_reservations (
  bucket text not null,
  object_name text not null,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  state text not null check(state in ('reserved','ready','cleanup','cleaned')),
  created_at timestamptz not null default clock_timestamp(),
  primary key(bucket,object_name)
);
alter table private.phase15_upload_reservations enable row level security;
revoke all on private.phase15_upload_reservations from public,anon,authenticated,service_role;

create function public.reserve_phase15_upload(p_user uuid,p_kind text,p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare b text; maximum integer;
begin
  b := case p_kind when 'avatar' then 'avatars' when 'logo' then 'startup-logos'
    when 'resume' then 'resumes' when 'pitch_deck' then 'pitch-decks' end;
  maximum := case p_kind when 'avatar' then 10 when 'logo' then 10
    when 'resume' then 10 when 'pitch_deck' then 5 end;
  if p_user is null or b is null or p_name is null
     or split_part(p_name,'/',1) <> p_user::text or length(p_name)>256 then
    raise exception 'Invalid upload reservation' using errcode='42501';
  end if;
  if exists(select 1 from storage.objects where bucket_id=b and name=p_name) then
    raise exception 'Object path already exists' using errcode='23505';
  end if;
  perform private.phase15_take_quota(p_user,'upload:'||p_kind,maximum);
  insert into private.phase15_upload_reservations(bucket,object_name,user_id,state)
    values(b,p_name,p_user,'reserved');
end $$;
create function public.finish_phase15_upload(p_user uuid,p_bucket text,p_name text,p_success boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_success then
    if not exists(select 1 from storage.objects where bucket_id=p_bucket and name=p_name) then
      raise exception 'Uploaded object not found';
    end if;
    update private.phase15_upload_reservations set state='ready'
      where user_id=p_user and bucket=p_bucket and object_name=p_name and state='reserved';
  else
    update private.phase15_upload_reservations set state='cleanup'
      where user_id=p_user and bucket=p_bucket and object_name=p_name and state='reserved';
  end if;
  return found;
end
$$;
create function public.complete_phase15_cleanup(p_user uuid,p_bucket text,p_name text)
returns void language sql security definer set search_path = '' as $$
  update private.phase15_upload_reservations set state='cleaned'
    where user_id=p_user and bucket=p_bucket and object_name=p_name and state='cleanup'
      and not exists(select 1 from storage.objects where bucket_id=p_bucket and name=p_name)
$$;
revoke all on function public.reserve_phase15_upload(uuid,text,text),
  public.finish_phase15_upload(uuid,text,text,boolean),public.complete_phase15_cleanup(uuid,text,text) from public,anon,authenticated;
grant execute on function public.reserve_phase15_upload(uuid,text,text),
  public.finish_phase15_upload(uuid,text,text,boolean),public.complete_phase15_cleanup(uuid,text,text) to service_role;

create function private.phase15_upload_owned(p_bucket text,p_name text,p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from private.phase15_upload_reservations r
    where r.bucket=p_bucket and r.object_name=p_name and r.user_id=p_user
      and p_user=(select auth.uid()) and r.state='ready')
$$;
revoke all on function private.phase15_upload_owned(text,text,uuid) from public,anon;
grant execute on function private.phase15_upload_owned(text,text,uuid) to authenticated;
-- Service-role uploads bypass RLS. API users cannot insert, update, sign an
-- upload URL, or start a resumable upload in these buckets.
create policy phase15_no_insert on storage.objects as restrictive for insert to public
  with check (bucket_id not in ('avatars','startup-logos','resumes','pitch-decks','community-attachments'));
create policy phase15_no_update on storage.objects as restrictive for update to public
  using (bucket_id not in ('avatars','startup-logos','resumes','pitch-decks','community-attachments'))
  with check (bucket_id not in ('avatars','startup-logos','resumes','pitch-decks','community-attachments'));
create policy phase15_managed_read on storage.objects for select to authenticated
  using (bucket_id in ('avatars','startup-logos','resumes','pitch-decks')
    and private.phase15_upload_owned(bucket_id,name,(select auth.uid())));
create policy phase15_managed_delete on storage.objects for delete to authenticated
  using (bucket_id in ('avatars','startup-logos','resumes','pitch-decks')
    and private.phase15_upload_owned(bucket_id,name,(select auth.uid()))
    and not exists(select 1 from public.documents d where d.storage_key=storage.objects.name and d.status='active')
    and not exists(select 1 from public.profiles p where p.avatar_path=storage.objects.name)
    and not exists(select 1 from public.startups s where s.logo_path=storage.objects.name));

create function public.consume_password_quota() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  perform private.phase15_take_quota(auth.uid(),'password',5);
end $$;
revoke all on function public.consume_password_quota() from public,anon,service_role;
grant execute on function public.consume_password_quota() to authenticated;

-- Fail closed if inherited grants expose the private controls to API roles.
do $$ declare r text; begin
  foreach r in array array['anon','authenticated'] loop
    if has_any_column_privilege(r,'private.admin_mfa_factors','SELECT,INSERT,UPDATE')
       or has_table_privilege(r,'private.admin_mfa_factors','DELETE,TRUNCATE,TRIGGER')
       or has_any_column_privilege(r,'private.phase15_rate_limits','SELECT,INSERT,UPDATE')
       or has_table_privilege(r,'private.phase15_rate_limits','DELETE,TRUNCATE,TRIGGER')
       or has_any_column_privilege(r,'private.phase15_upload_reservations','SELECT,INSERT,UPDATE')
       or has_table_privilege(r,'private.phase15_upload_reservations','DELETE,TRUNCATE,TRIGGER')
       or has_function_privilege(r,'private.provision_admin(uuid)','EXECUTE')
       or has_function_privilege(r,'private.phase15_take_quota(uuid,text,integer)','EXECUTE') then
      raise exception 'Unexpected inherited privilege for %; review role memberships',r;
    end if;
  end loop;
  if has_function_privilege('anon','public.reserve_phase15_upload(uuid,text,text)','EXECUTE')
     or has_function_privilege('authenticated','public.reserve_phase15_upload(uuid,text,text)','EXECUTE')
     or has_function_privilege('anon','public.finish_phase15_upload(uuid,text,text,boolean)','EXECUTE')
     or has_function_privilege('authenticated','public.finish_phase15_upload(uuid,text,text,boolean)','EXECUTE')
     or has_function_privilege('anon','public.complete_phase15_cleanup(uuid,text,text)','EXECUTE')
     or has_function_privilege('authenticated','public.complete_phase15_cleanup(uuid,text,text)','EXECUTE')
     or not has_function_privilege('service_role','public.reserve_phase15_upload(uuid,text,text)','EXECUTE')
     or not has_function_privilege('service_role','public.finish_phase15_upload(uuid,text,text,boolean)','EXECUTE')
     or not has_function_privilege('service_role','public.complete_phase15_cleanup(uuid,text,text)','EXECUTE')
     or has_function_privilege('anon','public.consume_password_quota()','EXECUTE')
     or not has_function_privilege('authenticated','public.consume_password_quota()','EXECUTE')
  then
    raise exception 'Unexpected upload quota function privileges';
  end if;
end $$;

-- Existing documents remain readable. New attachments must use a validated server upload.
create or replace function public.replace_pitch_deck(
  p_startup_id uuid, p_expected_document_id uuid, p_new_document_id uuid,
  p_storage_key text, p_size_bytes bigint
) returns text language plpgsql security definer set search_path = '' as $$
declare v_current public.documents%rowtype;
begin
  if (select auth.uid()) is null or not exists (
    select 1 from public.profiles p where p.user_id = (select auth.uid())
      and p.role = 'founder' and p.onboarding_status = 'complete'
  ) then raise exception 'Founder onboarding required'; end if;
  perform 1 from public.startups s where s.id = p_startup_id
    and s.owner_id = (select auth.uid()) and s.status in ('draft','published') for update;
  if not found then raise exception 'Startup unavailable'; end if;
  if p_new_document_id is null or p_size_bytes not between 1 and 20971520
    or p_storage_key is null or p_storage_key not like (select auth.uid())::text || '/' || p_startup_id::text || '/%.pdf'
  then raise exception 'Invalid deck metadata'; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'pitch-decks'
    and o.name = p_storage_key and o.owner_id is null
    and private.phase15_upload_owned('pitch-decks',p_storage_key,(select auth.uid()))) then
    raise exception 'Private file upload not found';
  end if;

  select * into v_current from public.documents d where d.startup_id = p_startup_id
    and d.kind = 'pitch_deck' and d.status = 'active' for update;
  if v_current.id is distinct from p_expected_document_id
    or (v_current.id is not null and v_current.owner_id <> (select auth.uid())) then
    raise exception 'Active deck changed; refresh before uploading';
  end if;
  if v_current.id is not null then
    update public.documents set status = 'revoked' where id = v_current.id;
  end if;
  insert into public.documents(id,owner_id,startup_id,kind,storage_key,mime_type,size_bytes,status)
    values (p_new_document_id,(select auth.uid()),p_startup_id,'pitch_deck',p_storage_key,'application/pdf',p_size_bytes,'active');
  return v_current.storage_key;
end $$;

create or replace function private.guard_resume_document() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' and new.kind='pitch_deck' then
    if not exists (select 1 from storage.objects o where o.bucket_id='pitch-decks' and o.name=new.storage_key
      and o.owner_id is null and private.phase15_upload_owned('pitch-decks',new.storage_key,new.owner_id)) then
      raise exception 'Validated private deck upload not found';
    end if;
  end if;
  if tg_op='INSERT' and new.kind='resume' then
    if not exists (select 1 from storage.objects o where o.bucket_id='resumes' and o.name=new.storage_key
      and o.owner_id is null and private.phase15_upload_owned('resumes',new.storage_key,new.owner_id)) then
      raise exception 'Validated private resume upload not found';
    end if;
  elsif tg_op='UPDATE' and old.kind='resume' then
    if old.status='revoked' and new.status <> 'revoked' then raise exception 'Revoked resume cannot be reactivated'; end if;
    if new.status='revoked' and old.status='active' and exists (
      select 1 from public.applications a where a.resume_document_id=old.id) then
      raise exception 'A submitted application still references this resume';
    end if;
  end if;
  return new;
end $$;

