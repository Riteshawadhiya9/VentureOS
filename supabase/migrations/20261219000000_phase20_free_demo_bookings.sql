-- Operator activation is separate from deployment and defaults to off everywhere.
create table private.demo_booking_config (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false
);
insert into private.demo_booking_config values(true,false);
revoke all on private.demo_booking_config from public,anon,authenticated;

create table public.demo_bookings (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.mentor_slots(id),
  mentor_id uuid not null references public.profiles(user_id),
  requester_id uuid not null references public.profiles(user_id),
  status text not null default 'requested' check(status in ('requested','accepted','declined','cancelled','completed')),
  created_at timestamptz not null default now()
);
create unique index demo_booking_active_slot on public.demo_bookings(slot_id)
  where status in ('requested','accepted');
alter table public.demo_bookings enable row level security;
revoke all on public.demo_bookings from public,anon,authenticated;
grant select on public.demo_bookings to authenticated;
create policy demo_participants on public.demo_bookings for select to authenticated using (
  requester_id=(select auth.uid()) or mentor_id=(select auth.uid())
);
create policy demo_slot_participant on public.mentor_slots for select to authenticated using (
  exists(select 1 from public.demo_bookings b where b.slot_id=id and
    (b.requester_id=(select auth.uid()) or b.mentor_id=(select auth.uid())))
);
create function public.demo_booking_enabled() returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select enabled from private.demo_booking_config where singleton),false)
$$;
revoke all on function public.demo_booking_enabled() from public,anon;
grant execute on function public.demo_booking_enabled() to authenticated;

-- Paid fulfillment already takes this slot lock. Keep both paths mutually exclusive.
create function private.guard_demo_slot() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='bookings' then
    if exists(select 1 from public.demo_bookings where slot_id=new.slot_id and status in ('requested','accepted')) then
      raise exception 'Slot reserved for demo';
    end if;
  elsif new.status='unavailable' and exists(select 1 from public.demo_bookings where slot_id=new.id and status in ('requested','accepted')) then
    raise exception 'Cancel the demo booking first';
  end if;
  return new;
end $$;
revoke all on function private.guard_demo_slot() from public,anon,authenticated;
create trigger guard_demo_paid_conflict before insert on public.bookings for each row execute function private.guard_demo_slot();
create trigger guard_demo_slot_withdrawal before update of status on public.mentor_slots for each row execute function private.guard_demo_slot();
create function private.guard_demo_order() returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(90817001);
  if exists(select 1 from public.demo_bookings where slot_id=new.slot_id and status in ('requested','accepted')) then
    raise exception 'Slot reserved for demo'; end if;
  return new;
end $$;
revoke all on function private.guard_demo_order() from public,anon,authenticated;
create trigger guard_demo_order before insert on public.razorpay_orders for each row execute function private.guard_demo_order();

create function public.manage_demo_booking(p_action text,p_id uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); r text; s public.mentor_slots%rowtype; b public.demo_bookings%rowtype; result uuid;
begin
  if u is null or not exists(select 1 from auth.users where id=u and email_confirmed_at is not null) then
    raise exception 'Authentication required'; end if;
  select role into r from public.profiles where user_id=u and onboarding_status='complete';
  if r is null or r not in ('founder','investor','talent','mentor') then raise exception 'Access denied'; end if;
  perform pg_catalog.pg_advisory_xact_lock(90817001);
  if p_action='request' then
    if not public.demo_booking_enabled() or r not in ('founder','investor','talent') then raise exception 'Demo booking disabled or unauthorized'; end if;
    select * into s from public.mentor_slots where id=p_id for update;
    if not found or s.mentor_id=u or s.status<>'available' or s.starts_at<=now()
      or not exists(select 1 from public.profiles where user_id=s.mentor_id and role='mentor' and onboarding_status='complete')
      or exists(select 1 from public.bookings where slot_id=s.id and status in ('requested','accepted'))
      or exists(select 1 from public.razorpay_orders where slot_id=s.id and state in ('creating','created','captured'))
      or exists(select 1 from public.demo_bookings where slot_id=s.id and status in ('requested','accepted')) then
      raise exception 'Slot unavailable'; end if;
    insert into public.demo_bookings(slot_id,mentor_id,requester_id) values(s.id,s.mentor_id,u) returning id into result;
  else
    select * into b from public.demo_bookings where id=p_id for update;
    if not found then raise exception 'Booking unavailable'; end if;
    select * into s from public.mentor_slots where id=b.slot_id for update;
    if p_action='cancel' and b.status in ('requested','accepted') and u in (b.requester_id,s.mentor_id) then
      update public.demo_bookings set status='cancelled' where id=b.id;
    elsif p_action in ('accept','decline') and r='mentor' and u=s.mentor_id and b.status='requested'
      and (p_action='decline' or (s.status='available' and s.starts_at>now())) then
      update public.demo_bookings set status=case when p_action='accept' then 'accepted' else 'declined' end where id=b.id;
    elsif p_action='complete' and r='mentor' and u=s.mentor_id and b.status='accepted' and s.ends_at<=now() then
      update public.demo_bookings set status='completed' where id=b.id;
    else raise exception 'Booking unavailable'; end if;
    result:=b.id;
  end if;
  insert into public.notifications(recipient_id,kind,entity_id,event_key,payload)
    values(case when u=s.mentor_id then (select requester_id from public.demo_bookings where id=result) else s.mentor_id end,
      'demo_booking_'||p_action,result,'demo_booking:'||result::text||':'||p_action,'{}'::jsonb);
  return result;
end $$;
revoke all on function public.manage_demo_booking(text,uuid) from public,anon;
grant execute on function public.manage_demo_booking(text,uuid) to authenticated;

create or replace function public.get_open_mentor_slots(p_mentor_id uuid default null,p_limit integer default 100)
returns table(slot_id uuid,mentor_id uuid,starts_at timestamptz,ends_at timestamptz)
language sql stable security definer set search_path='' as $$
  select s.id,s.mentor_id,s.starts_at,s.ends_at from public.mentor_slots s
  join public.mentor_profiles mp on mp.user_id=s.mentor_id
  join public.profiles p on p.user_id=s.mentor_id
  where s.status='available' and s.starts_at>now() and (p_mentor_id is null or s.mentor_id=p_mentor_id)
    and p.role='mentor' and p.onboarding_status='complete'
    and not exists(select 1 from public.bookings b where b.slot_id=s.id and b.status in ('requested','accepted'))
    and not exists(select 1 from public.demo_bookings b where b.slot_id=s.id and b.status in ('requested','accepted'))
  order by s.starts_at,s.id limit greatest(1,least(coalesce(p_limit,100),200))
$$;
