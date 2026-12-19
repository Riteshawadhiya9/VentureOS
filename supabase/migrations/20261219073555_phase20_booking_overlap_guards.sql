-- Correct the Phase 20 participant policy without changing applied migrations.
drop policy demo_slot_participant on public.mentor_slots;
create policy demo_slot_participant on public.mentor_slots for select to authenticated using (
  exists(select 1 from public.demo_bookings b where b.slot_id=mentor_slots.id
    and (b.requester_id=(select auth.uid()) or b.mentor_id=(select auth.uid())))
);

-- All booking, checkout and demo RPCs already use this transaction lock.
-- This helper is called only after taking it. Include pending reservations
-- and unexpired checkout holds, and exclude the row being transitioned.
create function private.booking_participant_conflict(
  p_slot uuid,p_requester uuid,p_paid uuid,p_demo uuid,p_order uuid
) returns boolean language sql volatile security definer set search_path='' as $$
  with target as (
    select mentor_id,starts_at,ends_at from public.mentor_slots where id=p_slot
  ), reservations as (
    select b.requester_id,s.mentor_id,s.starts_at,s.ends_at
      from public.bookings b join public.mentor_slots s on s.id=b.slot_id
      where b.status in ('requested','accepted') and b.id is distinct from p_paid
    union all
    select b.requester_id,s.mentor_id,s.starts_at,s.ends_at
      from public.demo_bookings b join public.mentor_slots s on s.id=b.slot_id
      where b.status in ('requested','accepted') and b.id is distinct from p_demo
    union all
    select o.requester_id,s.mentor_id,s.starts_at,s.ends_at
      from public.razorpay_orders o join public.mentor_slots s on s.id=o.slot_id
      where (o.state='captured' or (o.state in ('creating','created') and o.expires_at>now()))
        and o.id is distinct from p_order
  )
  select exists(select 1 from target t join reservations r
    on (r.requester_id in (p_requester,t.mentor_id) or r.mentor_id in (p_requester,t.mentor_id))
    and tstzrange(r.starts_at,r.ends_at,'[)') && tstzrange(t.starts_at,t.ends_at,'[)'))
$$;
revoke all on function private.booking_participant_conflict(uuid,uuid,uuid,uuid,uuid)
  from public,anon,authenticated;

create function private.guard_booking_participants() returns trigger
language plpgsql security definer set search_path='' as $$
declare conflict boolean; actual_mentor uuid;
begin
  perform pg_catalog.pg_advisory_xact_lock(90817001);
  if new.status not in ('requested','accepted') then return new; end if;
  select mentor_id into actual_mentor from public.mentor_slots where id=new.slot_id;
  if not found or actual_mentor=new.requester_id then raise exception 'Slot unavailable'; end if;
  if tg_table_name='demo_bookings' then
    if new.mentor_id is distinct from actual_mentor then raise exception 'Invalid mentor'; end if;
    conflict:=private.booking_participant_conflict(new.slot_id,new.requester_id,null,new.id,null);
  else
    conflict:=private.booking_participant_conflict(new.slot_id,new.requester_id,new.id,null,new.payment_order_id);
  end if;
  if conflict then raise exception 'A participant already has an overlapping session'; end if;
  return new;
end $$;
revoke all on function private.guard_booking_participants() from public,anon,authenticated;
create trigger guard_booking_participants before insert or update of status,slot_id,requester_id,payment_order_id
  on public.bookings for each row execute function private.guard_booking_participants();
create trigger guard_demo_participants before insert or update of status,slot_id,requester_id,mentor_id
  on public.demo_bookings for each row execute function private.guard_booking_participants();

create function private.guard_order_participants() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(90817001);
  if private.booking_participant_conflict(new.slot_id,new.requester_id,null,null,new.id) then
    raise exception 'A participant already has an overlapping session';
  end if;
  return new;
end $$;
revoke all on function private.guard_order_participants() from public,anon,authenticated;
create trigger guard_order_participants before insert on public.razorpay_orders
  for each row execute function private.guard_order_participants();

-- Active reservations depend on slot times and mentor identity. Do not move
-- a reserved slot underneath either booking path.
create function private.guard_reserved_slot_change() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(90817001);
  if (new.mentor_id,new.starts_at,new.ends_at) is distinct from (old.mentor_id,old.starts_at,old.ends_at)
    and (exists(select 1 from public.bookings where slot_id=old.id and status in ('requested','accepted'))
      or exists(select 1 from public.demo_bookings where slot_id=old.id and status in ('requested','accepted'))
      or exists(select 1 from public.razorpay_orders where slot_id=old.id
        and (state='captured' or (state in ('creating','created') and expires_at>now())))) then
    raise exception 'Cancel the reservation before changing this slot';
  end if;
  return new;
end $$;
revoke all on function private.guard_reserved_slot_change() from public,anon,authenticated;
create trigger guard_reserved_slot_change before update of mentor_id,starts_at,ends_at on public.mentor_slots
  for each row execute function private.guard_reserved_slot_change();

-- Retain the captured-payment checks and route late conflicting captures
-- to review rather than losing the durable captured state or retrying forever.

create or replace function public.finish_razorpay_order(p_order text,p_payment text,p_amount integer,p_currency text,
  p_user uuid default null,p_event text default null,p_hash text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_order public.razorpay_orders%rowtype; v_slot public.mentor_slots%rowtype; v_booking uuid; v_hash text;
begin
  if p_payment is null or p_payment !~ '^pay_[A-Za-z0-9]+$' then raise exception 'Invalid payment'; end if;
  perform pg_catalog.pg_advisory_xact_lock(90817001);
  select * into v_order from public.razorpay_orders where razorpay_order_id=p_order for update;
  if not found or (p_user is not null and v_order.requester_id<>p_user)
    or p_amount is distinct from v_order.amount_paise or p_currency is distinct from v_order.currency
    or v_order.state not in ('created','expired','captured','fulfilled','review')
    or (v_order.razorpay_payment_id is not null and v_order.razorpay_payment_id<>p_payment) then
    raise exception 'Payment mismatch'; end if;
  if p_event is not null then
    if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then raise exception 'Invalid event'; end if;
    insert into public.razorpay_events(event_id,body_hash,order_id) values(p_event,p_hash,v_order.id)
      on conflict(event_id) do nothing;
    select body_hash into v_hash from public.razorpay_events where event_id=p_event;
    if v_hash is distinct from p_hash then raise exception 'Event mismatch'; end if;
  end if;
  if v_order.state in ('fulfilled','review') then
    return jsonb_build_object('state',v_order.state,'booking_id',v_order.booking_id); end if;
  update public.razorpay_orders set state='captured',razorpay_payment_id=p_payment,updated_at=now() where id=v_order.id;
  select * into v_slot from public.mentor_slots where id=v_order.slot_id for update;
  if not found or v_order.state='expired' or v_order.expires_at<=now() or v_slot.status<>'available' or v_slot.starts_at<=now()
    or not exists(select 1 from public.profiles where user_id=v_slot.mentor_id and role='mentor' and onboarding_status='complete')
    or not exists(select 1 from public.profiles where user_id=v_order.requester_id and role in ('founder','investor','talent') and onboarding_status='complete')
    or exists(select 1 from public.bookings where slot_id=v_order.slot_id and status in ('requested','accepted'))
    or private.booking_participant_conflict(v_order.slot_id,v_order.requester_id,null,null,v_order.id) then
    update public.razorpay_orders set state='review',updated_at=now() where id=v_order.id;
    return jsonb_build_object('state','review','booking_id',null); end if;
  insert into public.bookings(slot_id,requester_id,meeting_note,status,payment_order_id)
    values(v_order.slot_id,v_order.requester_id,v_order.meeting_note,'requested',v_order.id) returning id into v_booking;
  update public.razorpay_orders set state='fulfilled',booking_id=v_booking,updated_at=now() where id=v_order.id;
  return jsonb_build_object('state','fulfilled','booking_id',v_booking);
end $$;


-- Raw slot reads must also exclude active demo reservations.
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
            and not exists (select 1 from public.demo_bookings d where d.slot_id=s.id and d.status in ('requested','accepted'))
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
