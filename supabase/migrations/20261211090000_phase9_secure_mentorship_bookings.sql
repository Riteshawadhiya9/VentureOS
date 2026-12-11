-- Availability is a publication flag; requested/accepted bookings reserve it.
-- All writes serialize through one transaction lock. The existing unique active
-- slot index and mentor overlap exclusion remain independent backstops.
revoke insert, update, delete on public.bookings, public.mentor_slots from authenticated;
revoke update(status) on public.bookings from authenticated;

create function public.manage_mentorship(p_action text, p_id uuid default null,
  p_start timestamptz default null, p_end timestamptz default null,
  p_note text default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  v_user uuid := auth.uid(); v_role text; v_slot public.mentor_slots%rowtype;
  v_booking public.bookings%rowtype; v_result uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select role into v_role from public.profiles where user_id=v_user and onboarding_status='complete';
  if v_role is null or v_role not in ('founder','investor','mentor','talent') then raise exception 'Complete onboarding first'; end if;
  perform pg_catalog.pg_advisory_xact_lock(90817001);
  if p_action='create_slot' then
    if v_role<>'mentor' or p_start is null or p_end is null or p_start<=now() or p_end<=p_start or p_end>p_start+interval '8 hours' then raise exception 'Invalid mentor availability'; end if;
    if not exists(select 1 from public.mentor_profiles where user_id=v_user) then raise exception 'Complete your mentor profile first'; end if;
    insert into public.mentor_slots(mentor_id,starts_at,ends_at,status) values(v_user,p_start,p_end,'available') returning id into v_result;
    return v_result;
  elsif p_action='hide_slot' then
    select * into v_slot from public.mentor_slots where id=p_id for update;
    if not found or v_role<>'mentor' or v_slot.mentor_id<>v_user then raise exception 'Slot unavailable'; end if;
    if exists(select 1 from public.bookings where slot_id=p_id and status in ('requested','accepted')) then raise exception 'Cancel the booking before withdrawing availability'; end if;
    update public.mentor_slots set status='unavailable' where id=p_id;
    return p_id;
  elsif p_action='request' then
    if v_role not in ('founder','investor','talent') then raise exception 'Your role cannot request mentorship'; end if;
    select * into v_slot from public.mentor_slots where id=p_id for update;
    if not found or v_slot.mentor_id=v_user or v_slot.status<>'available' or v_slot.starts_at<=now() then raise exception 'Slot unavailable'; end if;
    if not exists(select 1 from public.profiles where user_id=v_slot.mentor_id and role='mentor' and onboarding_status='complete') then raise exception 'Mentor unavailable'; end if;
    if length(coalesce(p_note,''))>3000 then raise exception 'Note is too long'; end if;
    if exists(select 1 from public.bookings where slot_id=p_id and status in ('requested','accepted')) then raise exception 'Slot already reserved'; end if;
    insert into public.bookings(slot_id,requester_id,meeting_note,status) values(p_id,v_user,nullif(btrim(p_note),''),'requested') returning id into v_result;
    return v_result;
  end if;
  select * into v_booking from public.bookings where id=p_id for update;
  if not found then raise exception 'Booking unavailable'; end if;
  select * into v_slot from public.mentor_slots where id=v_booking.slot_id for update;
  if v_booking.status not in ('requested','accepted') then raise exception 'Booking is final'; end if;
  if p_action='cancel' then
    if v_user<>v_booking.requester_id and (v_user<>v_slot.mentor_id or v_role<>'mentor') then raise exception 'Booking unavailable'; end if;
    update public.bookings set status='cancelled' where id=p_id;
  elsif p_action in ('accept','decline') then
    if v_role<>'mentor' or v_user<>v_slot.mentor_id or v_booking.status<>'requested' then raise exception 'Only the mentor may decide a pending request'; end if;
    if p_action='accept' then
      if v_slot.starts_at<=now() or v_slot.status<>'available' then raise exception 'Session is no longer available'; end if;
      if exists(select 1 from public.bookings b join public.mentor_slots s on s.id=b.slot_id where b.status='accepted' and b.id<>p_id and (b.requester_id=v_booking.requester_id or s.mentor_id=v_booking.requester_id or b.requester_id=v_slot.mentor_id or s.mentor_id=v_slot.mentor_id) and tstzrange(s.starts_at,s.ends_at,'[)') && tstzrange(v_slot.starts_at,v_slot.ends_at,'[)')) then raise exception 'A participant already has an overlapping session'; end if;
    end if;
    update public.bookings set status=case when p_action='accept' then 'accepted' else 'declined' end where id=p_id;
  elsif p_action='complete' then
    if v_role<>'mentor' or v_user<>v_slot.mentor_id or v_booking.status<>'accepted' or v_slot.ends_at>now() then raise exception 'Only ended accepted sessions can be completed'; end if;
    update public.bookings set status='completed' where id=p_id;
  else raise exception 'Unknown mentorship action'; end if;
  return p_id;
end $$;
revoke all on function public.manage_mentorship(text,uuid,timestamptz,timestamptz,text) from public,anon,authenticated;
grant execute on function public.manage_mentorship(text,uuid,timestamptz,timestamptz,text) to authenticated;
