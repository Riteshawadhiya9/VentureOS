-- Founder archive/restore keeps records recoverable and private while archived.
drop policy startup_update on public.startups;
create policy startup_update on public.startups for update to authenticated
  using (owner_id=(select auth.uid()) and status in ('draft','published','archived')
    and exists(select 1 from public.profiles where user_id=(select auth.uid()) and role='founder' and onboarding_status='complete'))
  with check (owner_id=(select auth.uid()) and status in ('draft','published','archived')
    and exists(select 1 from public.profiles where user_id=(select auth.uid()) and role='founder' and onboarding_status='complete'));

create function private.guard_startup_archive_transition()
returns trigger language plpgsql set search_path='' as $$
begin
  if current_user='authenticated' and old.status='archived' and new.status='published' then
    raise exception 'Restore archived startup to draft before publishing';
  end if;
  return new;
end;
$$;
create trigger guard_startup_archive_transition before update on public.startups
for each row execute function private.guard_startup_archive_transition();
