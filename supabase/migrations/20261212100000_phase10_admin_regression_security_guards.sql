-- Phase 10 regression fixes: preserve removal and verification authorization
-- at the database boundary while keeping the trusted admin RPC operational.

-- Owner UPDATE policies are permissive and allow status IN ('published','removed')
-- in WITH CHECK. Since RLS policies cannot compare OLD and NEW, enforce the
-- moderation transition invariant in the existing BEFORE UPDATE trigger.
create or replace function private.guard_immutable_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'profiles' then
    if new.user_id <> old.user_id or
       (new.role = 'admin' and old.role <> 'admin' and current_user not in ('postgres', 'supabase_admin')) then
      raise exception 'Protected profile identity';
    end if;
  elsif tg_table_name = 'investor_profiles' then
    if new.user_id <> old.user_id or
       (new.verified_at is distinct from old.verified_at and current_user not in ('postgres', 'supabase_admin')) then
      raise exception 'Protected investor verification';
    end if;
  elsif tg_table_name = 'mentor_profiles' then
    if new.user_id <> old.user_id or
       (new.verified_at is distinct from old.verified_at and current_user not in ('postgres', 'supabase_admin')) then
      raise exception 'Protected mentor verification';
    end if;
  elsif tg_table_name = 'startups' then
    if new.id <> old.id or new.owner_id <> old.owner_id then
      raise exception 'Protected startup identity';
    end if;
    if new.verified_at is distinct from old.verified_at and current_user not in ('postgres', 'supabase_admin') then
      raise exception 'Protected startup verification' using errcode = '42501';
    end if;
  elsif tg_table_name = 'documents' then
    if new.id <> old.id or new.owner_id <> old.owner_id or new.storage_key <> old.storage_key or
       new.kind <> old.kind or new.startup_id is distinct from old.startup_id then
      raise exception 'Protected document identity';
    end if;
  elsif tg_table_name = 'connections' then
    if new.id <> old.id or new.requester_id <> old.requester_id or new.recipient_id <> old.recipient_id then
      raise exception 'Protected connection participants';
    end if;
  elsif tg_table_name = 'jobs' then
    if new.id <> old.id or new.startup_id <> old.startup_id or new.creator_id <> old.creator_id then
      raise exception 'Protected job identity';
    end if;
  elsif tg_table_name = 'applications' then
    if new.id <> old.id or new.job_id <> old.job_id or new.talent_id <> old.talent_id or
       new.resume_document_id is distinct from old.resume_document_id then
      raise exception 'Protected application identity';
    end if;
  elsif tg_table_name = 'mentor_slots' then
    if new.id <> old.id or new.mentor_id <> old.mentor_id then
      raise exception 'Protected mentor slot identity';
    end if;
  elsif tg_table_name = 'bookings' then
    if new.id <> old.id or new.slot_id <> old.slot_id or new.requester_id <> old.requester_id then
      raise exception 'Protected booking identity';
    end if;
  elsif tg_table_name = 'posts' then
    if new.id <> old.id or new.author_id <> old.author_id or new.status = 'hidden' then
      raise exception 'Protected post fields';
    end if;
    if old.status = 'removed' and new.status = 'published'
       and current_user not in ('postgres', 'supabase_admin') then
      raise exception 'new row violates row-level security policy for table "posts"' using errcode = '42501';
    end if;
  elsif tg_table_name = 'comments' then
    if new.id <> old.id or new.author_id <> old.author_id or new.post_id <> old.post_id or
       new.status = 'hidden' then
      raise exception 'Protected comment fields';
    end if;
    if old.status = 'removed' and new.status = 'published'
       and current_user not in ('postgres', 'supabase_admin') then
      raise exception 'new row violates row-level security policy for table "comments"' using errcode = '42501';
    end if;
  elsif tg_table_name = 'notifications' then
    if new.id <> old.id or new.recipient_id <> old.recipient_id or new.kind <> old.kind or
       new.entity_id is distinct from old.entity_id or new.payload <> old.payload then
      raise exception 'Protected notification fields';
    end if;
  end if;
  return new;
end
$$;

-- RLS WITH CHECK on INSERT rejects a non-null verification timestamp and keeps
-- the existing regression's expected 42501 policy-denial behavior.
drop policy if exists startup_insert on public.startups;
create policy startup_insert on public.startups
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and status = 'draft'
    and verified_at is null
    and exists (
      select 1 from public.profiles
      where user_id = (select auth.uid())
        and role = 'founder'
        and onboarding_status = 'complete'
    )
  );

-- Also guard INSERT independently of permissive RLS policy OR-composition.
-- Trusted database owners keep the ability to seed or perform admin operations.
create or replace function private.guard_startup_verification_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.verified_at is not null and current_user not in ('postgres', 'supabase_admin') then
    raise exception 'new row violates row-level security policy for table "startups"'
      using errcode = '42501';
  end if;
  return new;
end
$$;

drop trigger if exists guard_startup_verification_insert on public.startups;
create trigger guard_startup_verification_insert
  before insert on public.startups
  for each row execute function private.guard_startup_verification_insert();

-- Tighten the current INSERT policy and independently validate the target in
-- a trigger. Permissive policies combine with OR, so policy checks alone are
-- insufficient if another permissive INSERT policy is added later.
drop policy if exists verification_insert on public.verification_requests;
create policy verification_insert on public.verification_requests
  for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and status = 'pending'
    and decided_by is null
    and (
      (target_type = 'startup' and exists (
        select 1 from public.startups s
        where s.id = target_id and s.owner_id = (select auth.uid())
      ) and exists (
        select 1 from public.profiles p
        where p.user_id = (select auth.uid())
          and p.role = 'founder'
          and p.onboarding_status = 'complete'
      ))
      or (target_type = 'investor' and target_id = (select auth.uid()) and exists (
        select 1 from public.profiles p
        where p.user_id = (select auth.uid()) and p.role = 'investor'
      ))
      or (target_type = 'mentor' and target_id = (select auth.uid()) and exists (
        select 1 from public.profiles p
        where p.user_id = (select auth.uid()) and p.role = 'mentor'
      ))
    )
  );

create or replace function private.guard_verification_request_target()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' and not (
    new.requester_id = (select auth.uid())
    and new.status = 'pending'
    and new.decided_by is null
    and (
    (new.target_type = 'startup' and exists (
      select 1 from public.startups s
      where s.id = new.target_id and s.owner_id = (select auth.uid())
    ) and exists (
      select 1 from public.profiles p
      where p.user_id = (select auth.uid())
        and p.role = 'founder'
        and p.onboarding_status = 'complete'
    ))
    or (new.target_type = 'investor' and new.target_id = (select auth.uid()) and exists (
      select 1 from public.profiles p
      where p.user_id = (select auth.uid()) and p.role = 'investor'
    ))
    or (new.target_type = 'mentor' and new.target_id = (select auth.uid()) and exists (
      select 1 from public.profiles p
      where p.user_id = (select auth.uid()) and p.role = 'mentor'
    ))
    )
  ) then
    raise exception 'new row violates row-level security policy for table "verification_requests"'
      using errcode = '42501';
  end if;
  return new;
end
$$;

drop trigger if exists guard_verification_request_target on public.verification_requests;
create trigger guard_verification_request_target
  before insert on public.verification_requests
  for each row execute function private.guard_verification_request_target();
