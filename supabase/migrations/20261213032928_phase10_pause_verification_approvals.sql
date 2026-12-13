-- Temporarily pause all new verification approvals until private evidence
-- review is implemented. This table trigger also covers direct Admin RPC calls.
-- A failed approval statement rolls back its earlier target timestamp update.
create function private.pause_verification_approvals()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'approved' then
      raise exception 'Verification approvals are paused pending private evidence review'
        using errcode = '42501';
    end if;
  elsif new.status = 'approved' and old.status is distinct from 'approved' then
    raise exception 'Verification approvals are paused pending private evidence review'
      using errcode = '42501';
  end if;
  return new;
end
$$;

revoke all on function private.pause_verification_approvals()
  from public, anon, authenticated;

create trigger pause_verification_approvals
  before insert or update on public.verification_requests
  for each row execute function private.pause_verification_approvals();
