-- Durable Test Mode webhook inbox. No raw payloads or secrets are retained.
create table public.razorpay_webhook_jobs (
  event_id text primary key check (event_id ~ '^[A-Za-z0-9_-]{1,200}$'),
  body_hash text not null check (body_hash ~ '^[0-9a-f]{64}$'),
  event_type text not null check (event_type ~ '^[a-z0-9._-]{1,100}$'),
  order_id text,
  payment_id text,
  state text not null check (state in ('pending','processing','done','ignored','review')),
  attempts integer not null default 0 check (attempts between 0 and 8),
  available_at timestamptz not null default now(),
  lease_until timestamptz,
  lease_token uuid,
  error_code text check (error_code in ('processing_failed','attempts_exhausted','fulfillment_review')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((event_type = 'payment.captured' and order_id ~ '^order_[A-Za-z0-9]+$'
    and payment_id ~ '^pay_[A-Za-z0-9]+$' and order_id is not null and payment_id is not null)
    or (event_type <> 'payment.captured' and order_id is null and payment_id is null)),
  check ((state = 'processing' and lease_token is not null and lease_until is not null)
    or (state <> 'processing' and lease_token is null and lease_until is null))
);
create index razorpay_webhook_ready on public.razorpay_webhook_jobs(available_at, created_at)
  where state in ('pending','processing');
alter table public.razorpay_webhook_jobs enable row level security;
revoke all on public.razorpay_webhook_jobs from public, anon, authenticated;

create function public.enqueue_razorpay_webhook(p_event text, p_hash text, p_type text,
  p_order text, p_payment text) returns void
language plpgsql security definer set search_path = '' as $$
declare j public.razorpay_webhook_jobs%rowtype;
begin
  insert into public.razorpay_webhook_jobs(event_id,body_hash,event_type,order_id,payment_id,state)
  values(p_event,p_hash,p_type,p_order,p_payment,case when p_type='payment.captured' then 'pending' else 'ignored' end)
  on conflict (event_id) do nothing;
  select * into strict j from public.razorpay_webhook_jobs where event_id=p_event;
  if j.body_hash is distinct from p_hash or j.event_type is distinct from p_type
    or j.order_id is distinct from p_order or j.payment_id is distinct from p_payment then
    raise exception 'Webhook event identity conflict' using errcode='23505';
  end if;
end $$;

create function public.claim_razorpay_webhook() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j public.razorpay_webhook_jobs%rowtype;
begin
  update public.razorpay_webhook_jobs set state='review',lease_token=null,lease_until=null,
    error_code='attempts_exhausted',updated_at=now()
    where state='processing' and lease_until<=now() and attempts>=8;
  select * into j from public.razorpay_webhook_jobs
    where attempts<8 and ((state='pending' and available_at<=now()) or
      (state='processing' and lease_until<=now()))
    order by available_at,created_at,event_id for update skip locked limit 1;
  if not found then return null; end if;
  update public.razorpay_webhook_jobs set state='processing',attempts=attempts+1,
    lease_token=gen_random_uuid(),lease_until=now()+interval '90 seconds',updated_at=now()
    where event_id=j.event_id returning * into j;
  return jsonb_build_object('event',j.event_id,'hash',j.body_hash,'order',j.order_id,
    'payment',j.payment_id,'token',j.lease_token);
end $$;

create function public.finish_razorpay_webhook(p_event text,p_token uuid,p_result text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_result not in ('done','retry','review') or p_result is null then
    raise exception 'Invalid webhook result';
  end if;
  update public.razorpay_webhook_jobs set
    state=case when p_result='retry' and attempts<8 then 'pending'
      when p_result='done' then 'done' else 'review' end,
    error_code=case when p_result='done' then null when p_result='review' then 'fulfillment_review'
      when attempts>=8 then 'attempts_exhausted' else 'processing_failed' end,
    available_at=now()+make_interval(secs=>least(300,5*power(2,attempts-1)::integer)),
    lease_token=null,lease_until=null,updated_at=now()
    where event_id=p_event and state='processing' and lease_token=p_token and lease_until>now();
  return found;
end $$;
revoke all on function public.enqueue_razorpay_webhook(text,text,text,text,text),
  public.claim_razorpay_webhook(),public.finish_razorpay_webhook(text,uuid,text) from public,anon,authenticated;
grant execute on function public.enqueue_razorpay_webhook(text,text,text,text,text),
  public.claim_razorpay_webhook(),public.finish_razorpay_webhook(text,uuid,text) to service_role;
