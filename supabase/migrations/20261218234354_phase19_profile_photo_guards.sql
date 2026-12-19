-- Avatar references must point to an owner-specific, completed managed upload.
-- Existing references remain readable until the owner changes or removes them.
-- Enforce the 1 MiB limit at Storage as well as in the application.
do $$
begin
  update storage.buckets
  set file_size_limit = least(coalesce(file_size_limit, 1048576), 1048576)
  where id = 'avatars';
  if not found then
    raise exception 'Required avatars bucket is missing';
  end if;
end $$;

create function private.phase19_guard_avatar_reference()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.avatar_path is not distinct from old.avatar_path
     and new.user_id is not distinct from old.user_id then
    return new;
  end if;
  if new.avatar_path is null then
    return new;
  end if;
  if new.avatar_path !~ ('^' || new.user_id::text ||
      '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](png|jpeg|webp)$')
     or not exists (
       select 1 from private.phase15_upload_reservations r
       join storage.objects o on o.bucket_id = r.bucket and o.name = r.object_name
       where r.bucket = 'avatars' and r.object_name = new.avatar_path
         and r.user_id = new.user_id and r.state = 'ready'
     ) then
    raise exception 'Avatar must reference a completed upload owned by the profile'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.phase19_guard_avatar_reference() from public, anon, authenticated;
create trigger phase19_guard_avatar_reference
before insert or update of avatar_path, user_id on public.profiles
for each row execute function private.phase19_guard_avatar_reference();
