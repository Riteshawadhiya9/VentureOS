-- Integration regression for FR-08. Run only on a disposable Supabase test DB.
-- All fixtures are synthetic and this script rolls the transaction back.
-- After Phase 18, successful requests use a transaction-local simulated capture.
begin;

create function pg_temp.phase18_test_paid_request(p_slot uuid, p_note text default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare o jsonb; r jsonb; token text := replace(gen_random_uuid()::text,'-','');
begin
  o := public.begin_razorpay_order(auth.uid(),p_slot,p_note);
  perform public.bind_razorpay_order((o->>'id')::uuid,'order_'||token);
  r := public.finish_razorpay_order('order_'||token,'pay_'||token,4900,'INR',auth.uid());
  if r->>'state'<>'fulfilled' then raise exception 'Synthetic capture did not fulfill'; end if;
  return (r->>'booking_id')::uuid;
end $$;
revoke all on function pg_temp.phase18_test_paid_request(uuid,text) from public;
grant execute on function pg_temp.phase18_test_paid_request(uuid,text) to authenticated;

insert into auth.users
  (id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values
  ('90000000-0000-4000-8000-000000000001','authenticated','authenticated','phase9-mentor-one@ventureos.invalid','',now(),'{}','{}',now(),now()),
  ('90000000-0000-4000-8000-000000000002','authenticated','authenticated','phase9-mentor-two@ventureos.invalid','',now(),'{}','{}',now(),now()),
  ('90000000-0000-4000-8000-000000000003','authenticated','authenticated','phase9-talent@ventureos.invalid','',now(),'{}','{}',now(),now()),
  ('90000000-0000-4000-8000-000000000004','authenticated','authenticated','phase9-investor@ventureos.invalid','',now(),'{}','{}',now(),now()),
  ('90000000-0000-4000-8000-000000000005','authenticated','authenticated','phase9-pending-mentor@ventureos.invalid','',now(),'{}','{}',now(),now())
on conflict (id) do nothing;

update public.profiles set
  role = case user_id
    when '90000000-0000-4000-8000-000000000001'::uuid then 'mentor'
    when '90000000-0000-4000-8000-000000000002'::uuid then 'mentor'
    when '90000000-0000-4000-8000-000000000003'::uuid then 'talent'
    else 'investor' end,
  name = 'Phase 9 Synthetic ' || user_id::text,
  onboarding_status = 'complete'
where user_id between '90000000-0000-4000-8000-000000000001'::uuid and '90000000-0000-4000-8000-000000000004'::uuid;

update public.profiles set role='mentor',name='Pending synthetic mentor'
where user_id='90000000-0000-4000-8000-000000000005'::uuid;

insert into public.mentor_profiles(user_id,headline,expertise)
values
  ('90000000-0000-4000-8000-000000000001','Synthetic Product Mentor','{Product,Climate}'),
  ('90000000-0000-4000-8000-000000000002','Synthetic Finance Mentor','{Finance,Climate}')
on conflict (user_id) do update set headline=excluded.headline,expertise=excluded.expertise;

set local role authenticated;

do $test$
declare
  m1 constant uuid := '90000000-0000-4000-8000-000000000001';
  m2 constant uuid := '90000000-0000-4000-8000-000000000002';
  talent constant uuid := '90000000-0000-4000-8000-000000000003';
  investor constant uuid := '90000000-0000-4000-8000-000000000004';
  pending_mentor constant uuid := '90000000-0000-4000-8000-000000000005';
  slot_one uuid;
  slot_two uuid;
  slot_three uuid;
  booking_one uuid;
  booking_two uuid;
  visible_count integer;
begin
  if has_table_privilege('authenticated','public.bookings','INSERT')
     or has_table_privilege('authenticated','public.bookings','UPDATE')
     or has_table_privilege('authenticated','public.mentor_slots','INSERT')
     or has_table_privilege('authenticated','public.mentor_slots','UPDATE') then
    raise exception 'Authenticated role retains a direct booking/slot write grant';
  end if;
  if not has_function_privilege('authenticated','public.manage_mentorship(text,uuid,timestamp with time zone,timestamp with time zone,text)','EXECUTE') then
    raise exception 'Authenticated role cannot execute the guarded lifecycle RPC';
  end if;

  perform set_config('request.jwt.claim.sub',m1::text,true);
  slot_one := public.manage_mentorship('create_slot',null,now()+interval '10 days',now()+interval '10 days 1 hour',null);
  slot_three := public.manage_mentorship('create_slot',null,now()+interval '20 days',now()+interval '20 days 1 hour',null);
  begin
    perform public.manage_mentorship('create_slot',null,now()+interval '10 days 30 minutes',now()+interval '10 days 90 minutes',null);
    raise exception 'Expected mentor overlapping-slot rejection';
  exception when exclusion_violation then null;
  end;

  perform set_config('request.jwt.claim.sub',pending_mentor::text,true);
  begin
    perform public.manage_mentorship('create_slot',null,now()+interval '40 days',now()+interval '40 days 1 hour',null);
    raise exception 'Expected incomplete onboarding denial';
  exception when others then
    if sqlerrm not ilike '%Complete onboarding%' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub',talent::text,true);
  begin
    perform public.manage_mentorship('create_slot',null,now()+interval '40 days',now()+interval '40 days 1 hour',null);
    raise exception 'Expected non-mentor slot creation denial';
  exception when others then
    if sqlerrm not ilike '%Invalid mentor availability%' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub',m1::text,true);
  begin
    perform public.manage_mentorship('request',slot_one,null,null,null);
    raise exception 'Expected mentor requester-role denial';
  exception when others then
    if sqlerrm not ilike '%role cannot request%' then raise; end if;
  end;

  perform set_config('request.jwt.claim.sub',m2::text,true);
  slot_two := public.manage_mentorship('create_slot',null,now()+interval '10 days 30 minutes',now()+interval '10 days 90 minutes',null);

  perform set_config('request.jwt.claim.sub',talent::text,true);
  booking_one := pg_temp.phase18_test_paid_request(slot_one,'Synthetic booking request');
  select count(*) into visible_count from public.bookings where id=booking_one;
  if visible_count <> 1 then raise exception 'Requester should read its own booking'; end if;
  begin
    perform public.manage_mentorship('request',slot_one,null,null,null);
    raise exception 'Expected duplicate active slot request rejection';
  exception when others then
    if sqlerrm not ilike '%already reserved%' then raise; end if;
  end;

  perform set_config('request.jwt.claim.sub',investor::text,true);
  select count(*) into visible_count from public.bookings where id=booking_one;
  if visible_count <> 0 then raise exception 'Unrelated account can read another user booking'; end if;
  begin
    perform public.manage_mentorship('request',slot_one,null,null,null);
    raise exception 'Expected active slot reservation rejection';
  exception when others then
    if sqlerrm not ilike '%already reserved%' then raise; end if;
  end;
  begin
    perform public.manage_mentorship('cancel',booking_one,null,null,null);
    raise exception 'Expected cross-account cancellation denial';
  exception when others then
    if sqlerrm not ilike '%Booking unavailable%' then raise; end if;
  end;

  perform set_config('request.jwt.claim.sub',m2::text,true);
  begin
    perform public.manage_mentorship('accept',booking_one,null,null,null);
    raise exception 'Expected cross-mentor acceptance denial';
  exception when others then
    if sqlerrm not ilike '%Only the mentor%' then raise; end if;
  end;

  perform set_config('request.jwt.claim.sub',m1::text,true);
  perform public.manage_mentorship('accept',booking_one,null,null,null);

  perform set_config('request.jwt.claim.sub',talent::text,true);
  booking_two := pg_temp.phase18_test_paid_request(slot_two,null);
  perform set_config('request.jwt.claim.sub',m2::text,true);
  begin
    perform public.manage_mentorship('accept',booking_two,null,null,null);
    raise exception 'Expected overlapping confirmed participant session denial';
  exception when others then
    if sqlerrm not ilike '%overlapping session%' then raise; end if;
  end;

  perform set_config('request.jwt.claim.sub',talent::text,true);
  perform public.manage_mentorship('cancel',booking_one,null,null,null);
  perform set_config('request.jwt.claim.sub',investor::text,true);
  booking_one := pg_temp.phase18_test_paid_request(slot_one,'Slot released after cancellation');
  perform set_config('request.jwt.claim.sub',m1::text,true);
  perform public.manage_mentorship('cancel',booking_one,null,null,null);
  perform set_config('request.jwt.claim.sub',investor::text,true);
  booking_one := pg_temp.phase18_test_paid_request(slot_one,null);
  perform set_config('request.jwt.claim.sub',m1::text,true);
  perform public.manage_mentorship('decline',booking_one,null,null,null);

  perform set_config('request.jwt.claim.sub',talent::text,true);
  booking_one := pg_temp.phase18_test_paid_request(slot_one,null);
  perform set_config('request.jwt.claim.sub',m1::text,true);
  begin
    perform public.manage_mentorship('hide_slot',slot_one,null,null,null);
    raise exception 'Expected slot withdrawal denial while booking is active';
  exception when others then
    if sqlerrm not ilike '%Cancel the booking%' then raise; end if;
  end;
  perform public.manage_mentorship('cancel',booking_one,null,null,null);
  perform public.manage_mentorship('hide_slot',slot_one,null,null,null);
  -- A former requester retains slot details for their booking history.
  perform set_config('request.jwt.claim.sub',m2::text,true);
  select count(*) into visible_count from public.mentor_slots where id=slot_one;
  if visible_count <> 0 then raise exception 'Unavailable slot is visible under RLS'; end if;

  perform set_config('request.jwt.claim.sub',talent::text,true);
  begin
    perform public.manage_mentorship('accept',booking_two,null,null,null);
    raise exception 'Expected requester decision denial';
  exception when others then
    if sqlerrm not ilike '%Only the mentor%' then raise; end if;
  end;

  perform set_config('request.jwt.claim.sub',m1::text,true);
  begin
    perform public.manage_mentorship('complete',booking_two,null,null,null);
    raise exception 'Expected invalid completion denial';
  exception when others then
    if sqlerrm not ilike '%Only ended accepted sessions%' then raise; end if;
  end;
end
$test$;

reset role;
rollback;
