-- Phase 4C: a shared location and immutable completed role.
alter table public.profiles add column if not exists location text
  check (location is null or char_length(location) <= 120);
grant update (location) on public.profiles to authenticated;

create or replace function private.guard_completed_profile_role()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.onboarding_status = 'complete' and current_user not in ('postgres', 'supabase_admin') then
    if new.role is distinct from old.role or new.onboarding_status is distinct from old.onboarding_status then
      raise exception 'Completed profile role is locked';
    end if;
  end if;
  return new;
end;
$$;
create trigger guard_completed_profile_role
before update on public.profiles for each row
execute function private.guard_completed_profile_role();

-- Avatar cleanup is restricted to the authenticated owner and their prefix.
create policy avatars_delete on storage.objects for delete to authenticated
using (bucket_id='avatars' and owner_id=(select auth.uid())::text
  and (storage.foldername(name))[1]=(select auth.uid())::text);
