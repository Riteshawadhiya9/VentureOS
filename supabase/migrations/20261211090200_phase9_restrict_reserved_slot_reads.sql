-- Keep the public table API from bypassing get_open_mentor_slots' reserved-slot
-- filter. Authenticated participants and mentors retain only the slot rows
-- needed for their own booking history and availability management.
create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;
grant usage on schema app_private to authenticated;

create or replace function app_private.can_read_mentor_slot(p_slot_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from public.mentor_slots as s
      where s.id = p_slot_id
        and (
          s.mentor_id = (select auth.uid())
          or exists (
            select 1
            from public.bookings as b
            where b.slot_id = s.id
              and b.requester_id = (select auth.uid())
          )
          or (
            s.status = 'available'
            and s.starts_at > now()
            and exists (
              select 1
              from public.mentor_profiles as mp
              join public.profiles as p on p.user_id = mp.user_id
              where mp.user_id = s.mentor_id
                and p.role = 'mentor'
                and p.onboarding_status = 'complete'
            )
            and not exists (
              select 1
              from public.bookings as b
              where b.slot_id = s.id
                and b.status in ('requested', 'accepted')
            )
          )
        )
    )
$$;

revoke all on function app_private.can_read_mentor_slot(uuid) from public, anon, authenticated;
grant execute on function app_private.can_read_mentor_slot(uuid) to authenticated;

drop policy if exists slots_read on public.mentor_slots;
create policy slots_read on public.mentor_slots
  for select to authenticated
  using (app_private.can_read_mentor_slot(id));

revoke select on public.mentor_slots from anon;
