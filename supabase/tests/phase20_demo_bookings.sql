begin;
do $$
begin
  if public.demo_booking_enabled() then raise exception 'Demo must default off'; end if;
  if has_any_column_privilege('authenticated','public.demo_bookings','INSERT')
    or has_any_column_privilege('authenticated','public.demo_bookings','UPDATE')
    or has_table_privilege('authenticated','public.demo_bookings','DELETE')
    or has_function_privilege('anon','public.manage_demo_booking(text,uuid)','EXECUTE')
    or has_table_privilege('authenticated','private.demo_booking_config','UPDATE')
  then raise exception 'Unsafe demo booking grants'; end if;
end $$;
do $$
declare f uuid:=gen_random_uuid(); m uuid:=gen_random_uuid(); x uuid:=gen_random_uuid();
  s uuid:=gen_random_uuid(); b uuid; denied boolean;
begin
  insert into auth.users(id,email,email_confirmed_at) values
    (f,f::text||'@example.invalid',now()),(m,m::text||'@example.invalid',now()),(x,x::text||'@example.invalid',now());
  update public.profiles set role=case when user_id=m then 'mentor' else 'talent' end,
    onboarding_status='complete' where user_id in (f,m,x);
  insert into public.mentor_profiles(user_id) values(m) on conflict do nothing;
  insert into public.mentor_slots(id,mentor_id,starts_at,ends_at)
    values(s,m,now()+interval '2 days',now()+interval '2 days 1 hour');
  perform set_config('request.jwt.claim.sub',f::text,true);
  execute 'set local role authenticated';
  denied:=false;
  begin perform public.manage_demo_booking('request',s); exception when raise_exception then denied:=true; end;
  if not denied then raise exception 'Disabled mode allowed request'; end if;
  reset role;
  update private.demo_booking_config set enabled=true;
  execute 'set local role authenticated';
  b:=public.manage_demo_booking('request',s);
  denied:=false;
  begin perform public.manage_demo_booking('request',s); exception when raise_exception then denied:=true; end;
  if not denied then raise exception 'Duplicate accepted'; end if;
  reset role;
  denied:=false;
  begin insert into public.razorpay_orders(requester_id,slot_id) values(f,s);
  exception when raise_exception then denied:=true; end;
  if not denied then raise exception 'Paid checkout overlaps demo'; end if;
  denied:=false;
  begin insert into public.bookings(slot_id,requester_id) values(s,f);
  exception when raise_exception then denied:=true; end;
  if not denied then raise exception 'Unpaid booking accepted'; end if;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub',x::text,true);
  denied:=false;
  begin perform public.manage_demo_booking('cancel',b); exception when raise_exception then denied:=true; end;
  if not denied or exists(select 1 from public.demo_bookings where id=b) then raise exception 'Outsider access'; end if;
  perform set_config('request.jwt.claim.sub',f::text,true);
  perform public.manage_demo_booking('cancel',b);
  reset role;
  if not exists(select 1 from public.demo_bookings where id=b and status='cancelled')
    or (select count(*) from public.notifications where entity_id=b)<>2 then raise exception 'Cancellation or notifications failed'; end if;
end $$;
rollback;
