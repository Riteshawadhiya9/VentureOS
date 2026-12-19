-- Rollback-only. Execute as postgres on an isolated database or approved Testing.
begin;
set local lock_timeout='5s';
do $test$
declare
  f uuid:=gen_random_uuid(); x uuid:=gen_random_uuid(); m uuid:=gen_random_uuid(); n uuid:=gen_random_uuid();
  a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); d uuid:=gen_random_uuid();
  booking uuid; other uuid; ord jsonb; result jsonb; denied boolean; token text:=replace(gen_random_uuid()::text,'-','');
begin
  if current_user<>'postgres' then raise exception 'Run as postgres'; end if;
  if has_function_privilege('authenticated','private.booking_participant_conflict(uuid,uuid,uuid,uuid,uuid)','EXECUTE')
    or has_function_privilege('anon','private.guard_booking_participants()','EXECUTE')
    or has_table_privilege('authenticated','public.demo_bookings','INSERT') then
    raise exception 'Internal guard exposed';
  end if;
  insert into auth.users(id,email,email_confirmed_at) values
    (f,f::text||'@example.invalid',now()),(x,x::text||'@example.invalid',now()),
    (m,m::text||'@example.invalid',now()),(n,n::text||'@example.invalid',now());
  update public.profiles set role=case when user_id in (m,n) then 'mentor' else 'talent' end,
    onboarding_status='complete' where user_id in (f,x,m,n);
  insert into public.mentor_profiles(user_id) values(m),(n) on conflict do nothing;
  insert into public.mentor_slots(id,mentor_id,starts_at,ends_at) values
    (a,m,now()+interval '10 days',now()+interval '10 days 1 hour'),
    (b,n,now()+interval '10 days 30 minutes',now()+interval '10 days 90 minutes'),
    (c,n,now()+interval '11 days',now()+interval '11 days 1 hour'),
    (d,m,now()+interval '10 days 1 hour',now()+interval '10 days 2 hours');
  update private.demo_booking_config set enabled=true;
  perform set_config('request.jwt.claim.sub',f::text,true);
  execute 'set local role authenticated';
  booking:=public.manage_demo_booking('request',a);
  if not exists(select 1 from public.mentor_slots s where s.id=a) then raise exception 'Participant cannot read slot'; end if;
  denied:=false;
  begin perform public.manage_demo_booking('request',b);
  exception when raise_exception then
    if sqlerrm<>'A participant already has an overlapping session' then raise; end if; denied:=true;
  end;
  if not denied then raise exception 'Overlapping demo accepted'; end if;
  other:=public.manage_demo_booking('request',d);
  if other is null then raise exception 'Adjacent slot denied'; end if;
  perform public.manage_demo_booking('cancel',other);
  perform set_config('request.jwt.claim.sub',x::text,true);
  if exists(select 1 from public.mentor_slots s where s.id=a)
    or exists(select 1 from public.demo_bookings d where d.id=booking) then raise exception 'Outsider visibility'; end if;
  perform set_config('request.jwt.claim.sub',m::text,true);
  if not exists(select 1 from public.mentor_slots s where s.id=a) then raise exception 'Mentor cannot read slot'; end if;
  perform public.manage_demo_booking('accept',booking);
  perform set_config('request.jwt.claim.sub',f::text,true);
  perform public.manage_demo_booking('cancel',booking);
  reset role;
  if (select count(*) from public.notifications where entity_id=booking)<>3 then raise exception 'Notification mismatch'; end if;
  ord:=public.begin_razorpay_order(f,b,null);
  denied:=false;
  execute 'set local role authenticated';
  begin perform public.manage_demo_booking('request',a);
  exception when raise_exception then
    if sqlerrm<>'A participant already has an overlapping session' then raise; end if; denied:=true;
  end;
  reset role;
  if not denied then raise exception 'Demo overlaps paid checkout'; end if;
  perform public.bind_razorpay_order((ord->>'id')::uuid,'order_'||token);
  result:=public.finish_razorpay_order('order_'||token,'pay_'||token,4900,'INR',f);
  if result->>'state'<>'fulfilled' then raise exception 'Paid fulfillment failed'; end if;
  denied:=false;
  execute 'set local role authenticated';
  begin perform public.manage_demo_booking('request',a);
  exception when raise_exception then
    if sqlerrm<>'A participant already has an overlapping session' then raise; end if; denied:=true;
  end;
  reset role;
  if not denied then raise exception 'Demo overlaps paid booking'; end if;
  perform set_config('request.jwt.claim.sub',f::text,true);
  perform public.manage_mentorship('cancel',(result->>'booking_id')::uuid);
  execute 'set local role authenticated';
  other:=public.manage_demo_booking('request',a);
  if other is null then raise exception 'Cancelled slot not reusable'; end if;
  perform public.manage_demo_booking('cancel',other);
  reset role;
  -- An expired checkout may capture after a new reservation. Preserve it for review.
  ord:=public.begin_razorpay_order(f,c,null);
  perform public.bind_razorpay_order((ord->>'id')::uuid,'order_'||token||'late');
  update public.razorpay_orders set state='expired' where id=(ord->>'id')::uuid;
  execute 'set local role authenticated';
  other:=public.manage_demo_booking('request',c);
  reset role;
  result:=public.finish_razorpay_order('order_'||token||'late','pay_'||token||'late',4900,'INR',f);
  if result->>'state'<>'review' or exists(select 1 from public.bookings where payment_order_id=(ord->>'id')::uuid) then
    raise exception 'Late conflicting capture was fulfilled'; end if;
  execute 'set local role authenticated';
  perform public.manage_demo_booking('cancel',other);
  reset role;
end $test$;
rollback;
