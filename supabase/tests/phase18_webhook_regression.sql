-- Local synthetic, rollback-only webhook queue regression.
begin;
create temporary table webhook_checks (name text, ok boolean);
create function pg_temp.check_webhook(n text, v boolean) returns void language plpgsql as $$
begin
  insert into webhook_checks values(n,coalesce(v,false));
end $$;
do $$
declare j jsonb; k jsonb; conflict boolean := false; h text := repeat('a',64);
begin
  perform pg_temp.check_webhook('RLS enabled', (select relrowsecurity from pg_class where oid='public.razorpay_webhook_jobs'::regclass));
  perform pg_temp.check_webhook('no API table privileges', not has_table_privilege('authenticated','public.razorpay_webhook_jobs','SELECT,INSERT,UPDATE,DELETE')
    and not has_table_privilege('anon','public.razorpay_webhook_jobs','SELECT,INSERT,UPDATE,DELETE'));
  perform pg_temp.check_webhook('no API RPC execution', not has_function_privilege('authenticated','public.enqueue_razorpay_webhook(text,text,text,text,text)','EXECUTE')
    and not has_function_privilege('anon','public.claim_razorpay_webhook()','EXECUTE')
    and not has_function_privilege('authenticated','public.finish_razorpay_webhook(text,uuid,text)','EXECUTE'));
  perform pg_temp.check_webhook('service RPC execution', has_function_privilege('service_role','public.enqueue_razorpay_webhook(text,text,text,text,text)','EXECUTE')
    and has_function_privilege('service_role','public.claim_razorpay_webhook()','EXECUTE')
    and has_function_privilege('service_role','public.finish_razorpay_webhook(text,uuid,text)','EXECUTE'));
  perform public.enqueue_razorpay_webhook('synthetic_event',h,'payment.captured','order_Test1','pay_Test1');
  perform public.enqueue_razorpay_webhook('synthetic_event',h,'payment.captured','order_Test1','pay_Test1');
  perform pg_temp.check_webhook('duplicate receipt is one job',(select count(*)=1 from public.razorpay_webhook_jobs where event_id='synthetic_event'));
  begin
    perform public.enqueue_razorpay_webhook('synthetic_event',repeat('b',64),'payment.captured','order_Test1','pay_Test1');
  exception when unique_violation then conflict := true; end;
  perform pg_temp.check_webhook('conflicting replay rejected',conflict);
  perform public.enqueue_razorpay_webhook('synthetic_ignored',h,'payment.authorized',null,null);
  perform pg_temp.check_webhook('other event retained without processing',(select state='ignored' from public.razorpay_webhook_jobs where event_id='synthetic_ignored'));
  j := public.claim_razorpay_webhook();
  perform pg_temp.check_webhook('claim acquires lease',j->>'event'='synthetic_event' and j->>'token' is not null);
  perform pg_temp.check_webhook('active lease not reissued',public.claim_razorpay_webhook() is null);
  perform pg_temp.check_webhook('wrong token rejected',not public.finish_razorpay_webhook('synthetic_event',gen_random_uuid(),'done'));
  perform pg_temp.check_webhook('failure schedules retry',public.finish_razorpay_webhook('synthetic_event',(j->>'token')::uuid,'retry'));
  perform pg_temp.check_webhook('retry delayed',(select state='pending' and attempts=1 and available_at>now() from public.razorpay_webhook_jobs where event_id='synthetic_event'));
  update public.razorpay_webhook_jobs set available_at=now()-interval '1 second' where event_id='synthetic_event';
  j := public.claim_razorpay_webhook();
  update public.razorpay_webhook_jobs set lease_until=now()-interval '1 second' where event_id='synthetic_event';
  k := public.claim_razorpay_webhook();
  perform pg_temp.check_webhook('interrupted lease reclaimed',k->>'event'='synthetic_event' and k->>'token'<>j->>'token');
  perform pg_temp.check_webhook('stale worker cannot finish',not public.finish_razorpay_webhook('synthetic_event',(j->>'token')::uuid,'done'));
  perform pg_temp.check_webhook('current worker completes',public.finish_razorpay_webhook('synthetic_event',(k->>'token')::uuid,'done'));
  perform pg_temp.check_webhook('completed job not reissued',public.claim_razorpay_webhook() is null);
  perform public.enqueue_razorpay_webhook('synthetic_exhausted',h,'payment.captured','order_Test2','pay_Test2');
  update public.razorpay_webhook_jobs set state='processing',attempts=8,lease_token=gen_random_uuid(),lease_until=now()-interval '1 second'
    where event_id='synthetic_exhausted';
  perform public.claim_razorpay_webhook();
  perform pg_temp.check_webhook('exhausted interrupted job requires review',(select state='review' and error_code='attempts_exhausted'
    from public.razorpay_webhook_jobs where event_id='synthetic_exhausted'));
end $$;
select name,case when ok then 'PASS' else 'FAIL' end as result from webhook_checks order by name;
select count(*) filter(where ok) as pass_count,count(*) filter(where not ok) as fail_count from webhook_checks;
rollback;