-- Public discovery must not advertise slots already reserved by a pending or
-- accepted booking. Keep reservation state private and return only open slots.
create function public.get_open_mentor_slots(
  p_mentor_id uuid default null,
  p_limit integer default 100
) returns table(
  slot_id uuid,
  mentor_id uuid,
  starts_at timestamptz,
  ends_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.mentor_id, s.starts_at, s.ends_at
  from public.mentor_slots as s
  join public.mentor_profiles as mp on mp.user_id = s.mentor_id
  join public.profiles as p on p.user_id = s.mentor_id
  where s.status = 'available'
    and s.starts_at > now()
    and (p_mentor_id is null or s.mentor_id = p_mentor_id)
    and p.role = 'mentor'
    and p.onboarding_status = 'complete'
    and not exists (
      select 1
      from public.bookings as b
      where b.slot_id = s.id
        and b.status in ('requested', 'accepted')
    )
  order by s.starts_at, s.id
  limit greatest(1, least(coalesce(p_limit, 100), 200))
$$;

revoke all on function public.get_open_mentor_slots(uuid, integer) from public, anon, authenticated;
grant execute on function public.get_open_mentor_slots(uuid, integer) to anon, authenticated;
