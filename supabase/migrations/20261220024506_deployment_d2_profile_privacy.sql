-- D2: expose a bounded profile projection through column grants and row policies.
-- Public identity cards omit biographies and locations for non-listed members.
-- Account timestamps and any future columns are not public by default.
create function private.d2_profile_is_listed(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p where p.user_id=p_user and p.onboarding_status='complete'
      and ((p.role='investor' and exists(select 1 from public.investor_profiles i where i.user_id=p.user_id))
        or (p.role='mentor' and exists(select 1 from public.mentor_profiles m where m.user_id=p.user_id)))
  )
$$;
create function private.d2_profile_is_related(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and (
    exists(select 1 from public.applications a join public.jobs j on j.id=a.job_id
      join public.startups s on s.id=j.startup_id
      where a.talent_id=p_user and s.owner_id=(select auth.uid()) and a.status<>'withdrawn')
  )
$$;
revoke all on function private.d2_profile_is_listed(uuid), private.d2_profile_is_related(uuid) from public, anon, authenticated;
grant execute on function private.d2_profile_is_listed(uuid) to anon, authenticated;
grant execute on function private.d2_profile_is_related(uuid) to authenticated;

-- A deliberately narrow public projection supports member and community labels.
create view public.profile_summaries with (security_barrier=true, security_invoker=false) as
select user_id, name, role, avatar_path from public.profiles
where onboarding_status='complete' and role in ('founder','investor','mentor','talent');
revoke all on public.profile_summaries from public, anon, authenticated;
grant select on public.profile_summaries to anon, authenticated;

-- A pending request needs only the recipient's public identity. Do not grant
-- full-profile access merely because the requester sent an invitation.
drop policy connections_insert on public.connections;
create policy connections_insert on public.connections for insert to authenticated
with check (
  requester_id=(select auth.uid()) and requester_id<>recipient_id and status='pending'
  and exists(select 1 from public.profile_summaries p where p.user_id=requester_id)
  and exists(select 1 from public.profile_summaries p where p.user_id=recipient_id)
);

drop policy if exists profiles_public on public.profiles;
create policy profiles_discovery_read on public.profiles for select to anon, authenticated
using (private.d2_profile_is_listed(user_id));
create policy profiles_owner_read on public.profiles for select to authenticated
using (user_id = (select auth.uid()));
create policy profiles_related_read on public.profiles for select to authenticated
using (private.d2_profile_is_related(user_id));
create policy profiles_verified_admin_read on public.profiles for select to authenticated
using ((select private.is_admin()));

revoke select on public.profiles from public, anon, authenticated;
-- Table-level REVOKE does not remove separate column grants.
revoke select (user_id, role, name, bio, avatar_path, onboarding_status, created_at, updated_at, location)
  on public.profiles from public, anon, authenticated;
grant select (user_id, role, name, bio, avatar_path, onboarding_status, location)
  on public.profiles to anon, authenticated;

-- Mentor details are public only for completed Mentor profiles.
drop policy if exists mentor_public on public.mentor_profiles;
create policy mentor_public on public.mentor_profiles for select to anon, authenticated
using (exists (
  select 1 from public.profiles p where p.user_id = mentor_profiles.user_id
    and p.role = 'mentor' and p.onboarding_status = 'complete'
));
-- Owners must still be able to read and edit their details during onboarding.
create policy mentor_owner_read on public.mentor_profiles for select to authenticated
using (user_id = (select auth.uid()));
create policy investor_owner_read on public.investor_profiles for select to authenticated
using (user_id = (select auth.uid()));

-- Fail closed if a shared/inherited grant defeats the column restriction.
do $$ declare api_role text; begin
  if (select pg_get_userbyid(relowner) from pg_class where oid='public.profile_summaries'::regclass)
       not in ('postgres','supabase_admin')
     or (select pg_get_userbyid(proowner) from pg_proc where oid='private.d2_profile_is_listed(uuid)'::regprocedure)
       not in ('postgres','supabase_admin')
     or (select pg_get_userbyid(proowner) from pg_proc where oid='private.d2_profile_is_related(uuid)'::regprocedure)
       not in ('postgres','supabase_admin') then
    raise exception 'D2 profile controls require a trusted operator owner';
  end if;
  foreach api_role in array array['anon','authenticated'] loop
    if has_table_privilege(api_role,'public.profiles','SELECT')
       or has_column_privilege(api_role,'public.profiles','created_at','SELECT')
       or has_column_privilege(api_role,'public.profiles','updated_at','SELECT')
       or has_any_column_privilege(api_role,'public.profile_summaries','INSERT')
       or has_any_column_privilege(api_role,'public.profile_summaries','UPDATE')
       or has_table_privilege(api_role,'public.profile_summaries','DELETE') then
      raise exception 'Unexpected effective D2 profile privilege for %', api_role;
    end if;
  end loop;
end $$;
