-- One-time mentor consultation orders. Existing bookings remain valid.
create table public.razorpay_orders (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(user_id),
  slot_id uuid not null references public.mentor_slots(id),
  meeting_note text check (char_length(meeting_note) <= 3000),
  amount_paise integer not null default 4900 check (amount_paise = 4900),
  currency text not null default 'INR' check (currency = 'INR'),
  state text not null default 'creating' check (state in ('creating','created','expired','captured','fulfilled','review')),
  razorpay_order_id text unique,
  razorpay_payment_id text unique,
  booking_id uuid unique references public.bookings(id),
  expires_at timestamptz not null default (now()+interval '15 minutes'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index razorpay_one_slot_checkout on public.razorpay_orders(slot_id)
  where state in ('creating','created');
alter table public.razorpay_orders enable row level security;
revoke all on public.razorpay_orders from public,anon,authenticated;
grant select(id,slot_id,amount_paise,currency,state,booking_id,created_at) on public.razorpay_orders to authenticated;
grant select on public.razorpay_orders to service_role;
create policy razorpay_order_owner on public.razorpay_orders for select to authenticated
  using (requester_id = (select auth.uid()));

create table public.razorpay_events (
  event_id text primary key check (char_length(event_id) between 1 and 200),
  body_hash text not null check (body_hash ~ '^[0-9a-f]{64}$'),
  order_id uuid not null references public.razorpay_orders(id),
  received_at timestamptz not null default now()
);
alter table public.razorpay_events enable row level security;
revoke all on public.razorpay_events from public,anon,authenticated;

alter table public.bookings add column payment_order_id uuid unique references public.razorpay_orders(id);

-- Even the existing SECURITY DEFINER mentorship RPC must pass this guard.
create function private.require_captured_booking_payment() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.payment_order_id is null or not exists (
    select 1 from public.razorpay_orders o where o.id=new.payment_order_id
      and o.state='captured' and o.requester_id=new.requester_id and o.slot_id=new.slot_id
  ) then raise exception 'A captured consultation payment is required'; end if;
  return new;
end $$;
revoke all on function private.require_captured_booking_payment() from public,anon,authenticated;
create trigger require_captured_booking_payment before insert on public.bookings
  for each row execute function private.require_captured_booking_payment();

create function private.guard_checkout_slot_withdrawal() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.status='unavailable' and old.status is distinct from new.status and exists (
    select 1 from public.razorpay_orders where slot_id=old.id and state in ('creating','created') and expires_at>now()
  ) then raise exception 'Wait for the active checkout to expire'; end if;
  return new;
end $$;
revoke all on function private.guard_checkout_slot_withdrawal() from public,anon,authenticated;
create trigger guard_checkout_slot_withdrawal before update of status on public.mentor_slots
  for each row execute function private.guard_checkout_slot_withdrawal();

-- Service-only entry points. The server supplies the user after auth.getUser().
create function public.begin_razorpay_order(p_user uuid,p_slot uuid,p_note text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_order public.razorpay_orders%rowtype; v_slot public.mentor_slots%rowtype; v_new boolean := false;
begin
  perform pg_catalog.pg_advisory_xact_lock(90817001);
  if not exists(select 1 from public.profiles p join auth.users u on u.id=p.user_id
    where p.user_id=p_user and p.onboarding_status='complete' and p.role in ('founder','investor','talent')
      and u.email_confirmed_at is not null) or char_length(coalesce(p_note,''))>3000 then
    raise exception 'Invalid requester'; end if;
  select * into v_slot from public.mentor_slots where id=p_slot for update;
  if not found or v_slot.mentor_id=p_user or v_slot.status<>'available' or v_slot.starts_at<=now()
    or not exists(select 1 from public.profiles where user_id=v_slot.mentor_id and role='mentor' and onboarding_status='complete')
    or exists(select 1 from public.bookings where slot_id=p_slot and status in ('requested','accepted')) then
    raise exception 'Slot unavailable'; end if;
  update public.razorpay_orders set state='expired',updated_at=now()
    where slot_id=p_slot and state in ('creating','created') and expires_at<=now();
  if exists(select 1 from public.razorpay_orders where requester_id=p_user and slot_id=p_slot and state in ('captured','review')) then
    raise exception 'Payment requires review'; end if;
  select * into v_order from public.razorpay_orders where requester_id=p_user and slot_id=p_slot
    and state in ('creating','created','captured','review') for update;
  if not found then
    if exists(select 1 from public.razorpay_orders where slot_id=p_slot and state in ('creating','created')) then
      raise exception 'Slot checkout in progress'; end if;
    if (select count(*) from public.razorpay_orders where requester_id=p_user and created_at>now()-interval '10 minutes') >= 10 then
      raise exception 'Order limit reached'; end if;
    insert into public.razorpay_orders(requester_id,slot_id,meeting_note)
      values(p_user,p_slot,nullif(btrim(p_note),'')) returning * into v_order;
    v_new := true;
  end if;
  return jsonb_build_object('id',v_order.id,'state',v_order.state,'order_id',v_order.razorpay_order_id,
    'amount',v_order.amount_paise,'currency',v_order.currency,'new',v_new);
end $$;

create function public.bind_razorpay_order(p_id uuid,p_order text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if p_order is null or p_order !~ '^order_[A-Za-z0-9]+$' then raise exception 'Invalid order'; end if;
  update public.razorpay_orders set razorpay_order_id=p_order,state='created',updated_at=now()
    where id=p_id and state='creating';
  if not found then raise exception 'Order is not creatable'; end if;
end $$;

create function public.finish_razorpay_order(p_order text,p_payment text,p_amount integer,p_currency text,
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
    or exists(select 1 from public.bookings where slot_id=v_order.slot_id and status in ('requested','accepted')) then
    update public.razorpay_orders set state='review',updated_at=now() where id=v_order.id;
    return jsonb_build_object('state','review','booking_id',null); end if;
  insert into public.bookings(slot_id,requester_id,meeting_note,status,payment_order_id)
    values(v_order.slot_id,v_order.requester_id,v_order.meeting_note,'requested',v_order.id) returning id into v_booking;
  update public.razorpay_orders set state='fulfilled',booking_id=v_booking,updated_at=now() where id=v_order.id;
  return jsonb_build_object('state','fulfilled','booking_id',v_booking);
end $$;

revoke all on function public.begin_razorpay_order(uuid,uuid,text), public.bind_razorpay_order(uuid,text),
  public.finish_razorpay_order(text,text,integer,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.begin_razorpay_order(uuid,uuid,text), public.bind_razorpay_order(uuid,text),
  public.finish_razorpay_order(text,text,integer,text,uuid,text,text) to service_role;
