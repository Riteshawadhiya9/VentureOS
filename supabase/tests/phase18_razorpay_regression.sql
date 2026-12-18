-- Run as postgres only in an approved isolated database after the migration.
-- All fixtures and simulated captured payments are rolled back.
begin;
set local lock_timeout='5s';
do $test$
declare
  mentor uuid := gen_random_uuid(); requester uuid := gen_random_uuid(); other_user uuid := gen_random_uuid();
  slot uuid := gen_random_uuid(); late_slot uuid := gen_random_uuid();
  o jsonb; again jsonb; result jsonb; order_uuid uuid; blocked boolean;
begin
  if current_user <> 'postgres' then raise exception 'Run as postgres'; end if;
  if has_function_privilege('authenticated','public.begin_razorpay_order(uuid,uuid,text)','EXECUTE')
    or has_function_privilege('authenticated','public.bind_razorpay_order(uuid,text)','EXECUTE')
    or has_function_privilege('authenticated','public.finish_razorpay_order(text,text,integer,text,uuid,text,text)','EXECUTE')
    or has_function_privilege('anon','public.finish_razorpay_order(text,text,integer,text,uuid,text,text)','EXECUTE')
    or has_any_column_privilege('authenticated','public.razorpay_orders','INSERT')
    or has_any_column_privilege('authenticated','public.razorpay_orders','UPDATE')
    or has_any_column_privilege('anon','public.razorpay_orders','INSERT')
    or has_any_column_privilege('authenticated','public.razorpay_events','INSERT')
    or has_function_privilege('anon','public.begin_razorpay_order(uuid,uuid,text)','EXECUTE')
    or has_function_privilege('anon','public.bind_razorpay_order(uuid,text)','EXECUTE')
    or not has_function_privilege('service_role','public.finish_razorpay_order(text,text,integer,text,uuid,text,text)','EXECUTE')
    or not (select relrowsecurity from pg_class where oid='public.razorpay_orders'::regclass)
    or not (select relrowsecurity from pg_class where oid='public.razorpay_events'::regclass) then
    raise exception 'Payment API grants are unsafe'; end if;
  insert into auth.users(id,email,email_confirmed_at) values
    (mentor,mentor::text||'@example.invalid',now()),
    (requester,requester::text||'@example.invalid',now()),
    (other_user,other_user::text||'@example.invalid',now());
  update public.profiles set role='mentor',onboarding_status='complete' where user_id=mentor;
  update public.profiles set role='founder',onboarding_status='complete' where user_id in (requester,other_user);
  insert into public.mentor_profiles(user_id) values(mentor);
  insert into public.mentor_slots(id,mentor_id,starts_at,ends_at) values
    (slot,mentor,now()+interval '2 days',now()+interval '2 days 1 hour'),
    (late_slot,mentor,now()+interval '3 days',now()+interval '3 days 1 hour');

  perform set_config('request.jwt.claim.sub',requester::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',requester,'role','authenticated')::text,true);
  perform set_config('role','authenticated',true);
  blocked := false;
  begin perform public.begin_razorpay_order(requester,slot,null);
    exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'Authenticated user can create an order directly'; end if;
  blocked := false;
  begin perform public.finish_razorpay_order('order_SyntheticOne','pay_SyntheticOne',4900,'INR',requester);
    exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'Authenticated user can fabricate capture'; end if;
  blocked := false;
  begin perform public.manage_mentorship('request',slot); exception when others then blocked := true; end;
  perform set_config('role','postgres',true);
  if not blocked or exists(select 1 from public.bookings where slot_id=slot) then raise exception 'Unpaid booking bypass'; end if;

  o := public.begin_razorpay_order(requester,slot,'synthetic note');
  again := public.begin_razorpay_order(requester,slot,'ignored retry');
  if not (o->>'new')::boolean or (again->>'new')::boolean or o->>'id' <> again->>'id' or (o->>'amount')::int<>4900 then
    raise exception 'Order idempotency or price failed'; end if;
  blocked := false;
  begin perform public.begin_razorpay_order(other_user,slot,null); exception when others then blocked := true; end;
  if not blocked then raise exception 'Concurrent slot checkout allowed'; end if;
  order_uuid := (o->>'id')::uuid;
  perform public.bind_razorpay_order(order_uuid,'order_SyntheticOne');
  blocked := false;
  begin perform public.finish_razorpay_order('order_SyntheticOne','pay_SyntheticOne',1,'INR',requester);
    exception when others then blocked := true; end;
  if not blocked then raise exception 'Wrong amount accepted'; end if;
  blocked := false;
  begin perform public.finish_razorpay_order('order_SyntheticOne','pay_SyntheticOne',4900,'USD',requester);
    exception when others then blocked := true; end;
  if not blocked then raise exception 'Wrong currency accepted'; end if;
  blocked := false;
  begin perform public.finish_razorpay_order('order_Unknown','pay_SyntheticOne',4900,'INR',requester);
    exception when others then blocked := true; end;
  if not blocked then raise exception 'Unknown order accepted'; end if;
  blocked := false;
  begin perform public.finish_razorpay_order('order_SyntheticOne','pay_SyntheticOne',4900,'INR',other_user);
    exception when others then blocked := true; end;
  if not blocked then raise exception 'Wrong owner accepted'; end if;
  result := public.finish_razorpay_order('order_SyntheticOne','pay_SyntheticOne',4900,'INR',requester);
  again := public.finish_razorpay_order('order_SyntheticOne','pay_SyntheticOne',4900,'INR',null,'event_synthetic',repeat('a',64));
  if result->>'state'<>'fulfilled' or result->>'booking_id' is null or result->>'booking_id'<>again->>'booking_id'
    or (select count(*) from public.bookings where slot_id=slot and requester_id=requester and payment_order_id=order_uuid)<>1 then
    raise exception 'Fulfillment or replay failed'; end if;
  blocked := false;
  begin perform public.finish_razorpay_order('order_SyntheticOne','pay_SyntheticOne',4900,'INR',null,'event_synthetic',repeat('b',64));
    exception when others then blocked := true; end;
  if not blocked then raise exception 'Conflicting event replay accepted'; end if;
  blocked := false;
  begin perform public.finish_razorpay_order('order_SyntheticOne','pay_Different',4900,'INR',requester);
    exception when others then blocked := true; end;
  if not blocked then raise exception 'Different payment accepted for fulfilled order'; end if;
  perform set_config('request.jwt.claim.sub',other_user::text,true);
  perform set_config('role','authenticated',true);
  if exists(select 1 from public.razorpay_orders where id=order_uuid) then
    raise exception 'Other user can read payment order'; end if;
  perform set_config('role','postgres',true);

  o := public.begin_razorpay_order(requester,late_slot,null);
  perform public.bind_razorpay_order((o->>'id')::uuid,'order_SyntheticLate');
  update public.razorpay_orders set expires_at=now()-interval '1 second' where id=(o->>'id')::uuid;
  result := public.finish_razorpay_order('order_SyntheticLate','pay_SyntheticLate',4900,'INR',requester);
  if result->>'state'<>'review' or exists(select 1 from public.bookings where slot_id=late_slot) then
    raise exception 'Late capture must require review'; end if;
end $test$;
select 'Phase 18 payment assertions passed' as result;
rollback;
