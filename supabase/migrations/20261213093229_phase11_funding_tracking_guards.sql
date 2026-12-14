-- Phase 11: one owner-scoped tracking row is a saved opportunity and its
-- personal status. Keep all existing Phase 10 authorization objects intact.

-- The original HTTPS prefix check accepts an empty host. This constraint
-- rejects malformed official-link shapes even if an Admin calls PostgREST
-- directly. Admins still verify that the domain is the actual source.
alter table public.funding_opportunities
  add constraint funding_source_url_host_check
  check (source_url ~* '^https://([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}([/?#][^[:space:]]*)?$');

-- The original mixed-role SELECT policy calls private.is_admin(), which anon
-- cannot EXECUTE. Separate anon reads so draft checks never evaluate that
-- helper; keep Admin access to drafts in the authenticated policy.
drop policy funding_public on public.funding_opportunities;
create policy funding_anon_read on public.funding_opportunities
  for select to anon using (status = 'published');
create policy funding_authenticated_read on public.funding_opportunities
  for select to authenticated using (status = 'published' or private.is_admin());

-- Record each Admin curation write in the existing append-only audit table.
-- RLS remains the authority for who may write the opportunity; this private
-- trigger runs as the migration owner so API clients need no audit-table grant.
create function private.audit_funding_opportunity_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare action_name text; previous_status text;
begin
  if tg_op = 'INSERT' then
    action_name := 'funding_create';
    previous_status := null;
  else
    previous_status := old.status;
    action_name := case
      when new.status is distinct from old.status and new.status = 'published' then 'funding_publish'
      when new.status is distinct from old.status and new.status = 'archived' then 'funding_archive'
      else 'funding_update'
    end;
  end if;
  insert into public.audit_logs(actor_id, action, target_type, target_id, metadata)
  values ((select auth.uid()), action_name, 'funding_opportunity', new.id,
          jsonb_build_object('before_status', previous_status, 'after_status', new.status,
                             'source_version', new.source_version));
  return new;
end $$;
revoke all on function private.audit_funding_opportunity_change() from public, anon, authenticated, service_role;
create trigger audit_funding_opportunity_change
  after insert or update on public.funding_opportunities
  for each row execute function private.audit_funding_opportunity_change();

-- An API user may change only their personal status. A row's owner and
-- opportunity are immutable through the API; the existing updated_at trigger
-- continues to maintain its timestamp.
revoke update on public.funding_tracking from public, anon, authenticated;
grant update(status), delete on public.funding_tracking to authenticated;

-- Replace the broad ALL policy. Permissive policies combine with OR, so
-- leaving tracking_self would bypass the published-target INSERT check.
drop policy tracking_self on public.funding_tracking;
create policy funding_tracking_read on public.funding_tracking
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy funding_tracking_save on public.funding_tracking
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'saved'
    and exists (
      select 1 from public.funding_opportunities o
      where o.id = opportunity_id and o.status = 'published'
    )
  );
create policy funding_tracking_status on public.funding_tracking
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy funding_tracking_unsave on public.funding_tracking
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Stop if an inherited or future grant still permits API changes to IDs or
-- timestamps. Trusted operator and service_role table rights are untouched.
do $$
begin
  if has_column_privilege('authenticated', 'public.funding_tracking', 'user_id', 'UPDATE')
     or has_column_privilege('authenticated', 'public.funding_tracking', 'opportunity_id', 'UPDATE')
     or has_column_privilege('authenticated', 'public.funding_tracking', 'created_at', 'UPDATE')
     or has_column_privilege('authenticated', 'public.funding_tracking', 'updated_at', 'UPDATE')
     or has_table_privilege('anon', 'public.funding_tracking', 'SELECT')
     or has_table_privilege('anon', 'public.funding_tracking', 'INSERT')
     or has_table_privilege('anon', 'public.funding_tracking', 'UPDATE')
     or has_table_privilege('anon', 'public.funding_tracking', 'DELETE') then
    raise exception 'Phase 11 funding tracking API privileges are broader than expected; inspect inherited grants';
  end if;
  if not has_column_privilege('authenticated', 'public.funding_tracking', 'status', 'UPDATE')
     or not has_table_privilege('authenticated', 'public.funding_tracking', 'DELETE')
     or not has_table_privilege('service_role', 'public.funding_tracking', 'UPDATE')
     or not has_table_privilege('service_role', 'public.funding_tracking', 'DELETE')
     or not has_table_privilege('postgres', 'public.funding_tracking', 'UPDATE') then
    raise exception 'Phase 11 funding tracking required privileges are missing';
  end if;
end $$;
