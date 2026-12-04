-- Phase 6: tighten existing polymorphic saves, interests, and connection transitions.
-- No table or account is deleted; unrelated Storage and startup policies remain intact.

drop policy if exists investor_public on public.investor_profiles;
create policy investor_public on public.investor_profiles for select to anon, authenticated
using (exists (
  select 1 from public.profiles p
  where p.user_id = investor_profiles.user_id and p.role = 'investor' and p.onboarding_status = 'complete'
));

drop policy if exists saves_self on public.saved_items;
create policy saves_self_read on public.saved_items for select to authenticated
using (user_id = (select auth.uid()));
create policy saves_self_delete on public.saved_items for delete to authenticated
using (user_id = (select auth.uid()));
create policy saves_self_insert on public.saved_items for insert to authenticated
with check (
  user_id = (select auth.uid()) and (
    entity_type <> 'startup' or (
      exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.role = 'investor' and p.onboarding_status = 'complete')
      and exists (select 1 from public.startups s where s.id = entity_id and s.status = 'published')
    )
  )
);

drop policy if exists interests_self on public.investment_interests;
create policy interests_self_read on public.investment_interests for select to authenticated
using (investor_id = (select auth.uid()));
create policy interests_self_insert on public.investment_interests for insert to authenticated
with check (
  investor_id = (select auth.uid()) and status = 'interested'
  and exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.role = 'investor' and p.onboarding_status = 'complete')
  and exists (select 1 from public.startups s where s.id = startup_id and s.status = 'published')
);
create policy interests_self_update on public.investment_interests for update to authenticated
using (investor_id = (select auth.uid()))
with check (
  investor_id = (select auth.uid()) and status in ('interested','withdrawn')
  and (status = 'withdrawn' or exists (select 1 from public.startups s where s.id = startup_id and s.status = 'published'))
);

create function private.guard_phase6_interest() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.investor_id <> old.investor_id or new.startup_id <> old.startup_id then
    raise exception 'Protected investment interest identity';
  end if;
  return new;
end $$;
create trigger guard_phase6_interest before update on public.investment_interests
for each row execute function private.guard_phase6_interest();
revoke all on function private.guard_phase6_interest() from public, anon, authenticated;

drop policy if exists connections_insert on public.connections;
create policy connections_insert on public.connections for insert to authenticated
with check (
  requester_id = (select auth.uid()) and requester_id <> recipient_id and status = 'pending'
  and exists (select 1 from public.profiles p where p.user_id = requester_id and p.onboarding_status = 'complete')
  and exists (select 1 from public.profiles p where p.user_id = recipient_id and p.onboarding_status = 'complete')
);
drop policy if exists connections_update on public.connections;
create policy connections_update on public.connections for update to authenticated
using (requester_id = (select auth.uid()) or recipient_id = (select auth.uid()))
with check (
  (recipient_id = (select auth.uid()) and status in ('accepted','declined'))
  or (requester_id = (select auth.uid()) and status in ('cancelled','pending'))
);

create function private.guard_phase6_connection() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.id <> old.id or new.requester_id <> old.requester_id or new.recipient_id <> old.recipient_id then
    raise exception 'Protected connection participants';
  end if;
  if not (
    (old.status = 'pending' and new.status in ('accepted','declined') and (select auth.uid()) = old.recipient_id)
    or (old.status = 'pending' and new.status = 'cancelled' and (select auth.uid()) = old.requester_id)
    or (old.status in ('declined','cancelled') and new.status = 'pending' and (select auth.uid()) = old.requester_id)
  ) then
    raise exception 'Invalid connection transition';
  end if;
  return new;
end $$;
create trigger guard_phase6_connection before update on public.connections
for each row execute function private.guard_phase6_connection();
revoke all on function private.guard_phase6_connection() from public, anon, authenticated;
