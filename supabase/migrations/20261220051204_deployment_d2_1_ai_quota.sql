-- D2.1: conservative, durable UTC budgets. Only trusted server code may reserve provider capacity.
create table private.copilot_budget_config (
  singleton boolean primary key default true check (singleton),
  user_daily integer not null default 5 check (user_daily between 1 and 100),
  admin_daily integer not null default 20 check (admin_daily between 1 and 100),
  global_daily integer not null default 50 check (global_daily between 1 and 1000),
  active_requests integer not null default 4 check (active_requests between 1 and 20)
);
insert into private.copilot_budget_config default values;
create table private.copilot_daily_usage (
  day date not null, principal text not null, requests integer not null default 0,
  tokens bigint not null default 0, successes integer not null default 0,
  failures integer not null default 0, exhausted integer not null default 0,
  cache_hits integer not null default 0, primary key(day,principal)
);
create table private.copilot_user_usage (
  day date not null, user_id uuid not null references auth.users(id) on delete cascade,
  requests integer not null, primary key(day,user_id)
);
create table private.copilot_request_leases (
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null, expires_at timestamptz not null, day date not null, primary key(user_id,request_id)
);
create table private.copilot_provider_limits (
  provider text primary key, daily_requests integer not null check(daily_requests between 1 and 1000),
  daily_tokens bigint not null check(daily_tokens between 1 and 10000000),
  cooldown_until timestamptz, lease_id uuid, lease_until timestamptz
);
insert into private.copilot_provider_limits(provider,daily_requests,daily_tokens) values
 ('gemini',20,200000),('groq',20,200000),('openrouter',10,100000),('gemini-embedding',60,300000);
create table private.copilot_index_leases (
  source_id uuid primary key references public.knowledge_sources(id) on delete cascade,
  lease_id uuid not null, expires_at timestamptz not null
);
create table private.copilot_public_cache (
  cache_key text primary key check(cache_key ~ '^[a-f0-9]{64}$'),
  answer jsonb not null, evidence jsonb not null,
  expires_at timestamptz not null, created_at timestamptz not null default now()
);
alter table private.copilot_budget_config enable row level security;
alter table private.copilot_daily_usage enable row level security;
alter table private.copilot_user_usage enable row level security;
alter table private.copilot_request_leases enable row level security;
alter table private.copilot_provider_limits enable row level security;
alter table private.copilot_index_leases enable row level security;
alter table private.copilot_public_cache enable row level security;
revoke all on private.copilot_budget_config, private.copilot_daily_usage, private.copilot_user_usage,
 private.copilot_request_leases, private.copilot_provider_limits, private.copilot_index_leases,
 private.copilot_public_cache from public,anon,authenticated,service_role;

create function public.copilot_begin_request(p_request_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); d date := (now() at time zone 'UTC')::date;
 cfg private.copilot_budget_config%rowtype; used integer; total integer; lim integer;
begin
 if u is null or p_request_id is null or not private.is_copilot_member() then
   return jsonb_build_object('allowed',false);
 end if;
 select * into cfg from private.copilot_budget_config where singleton for update;
 if not found then return jsonb_build_object('allowed',false); end if;
 delete from private.copilot_request_leases where expires_at <= now();
 if exists(select 1 from private.copilot_request_leases where user_id=u and request_id=p_request_id)
 or exists(select 1 from private.copilot_request_leases where user_id=u)
 or (select count(*) from private.copilot_request_leases)>=cfg.active_requests then
   return jsonb_build_object('allowed',false,'retryAt',now()+interval '15 seconds');
 end if;
 lim := case when private.is_admin() then cfg.admin_daily else cfg.user_daily end;
 select requests into used from private.copilot_user_usage where day=d and user_id=u;
 select requests into total from private.copilot_daily_usage where day=d and principal='requests';
 if coalesce(used,0)>=lim or coalesce(total,0)>=cfg.global_daily then
   insert into private.copilot_daily_usage(day,principal,exhausted) values(d,'requests',1)
   on conflict(day,principal) do update set exhausted=private.copilot_daily_usage.exhausted+1;
   return jsonb_build_object('allowed',false,'retryAt',((d+1)::timestamp at time zone 'UTC'));
 end if;
 insert into private.copilot_user_usage values(d,u,1)
 on conflict(day,user_id) do update set requests=private.copilot_user_usage.requests+1;
 insert into private.copilot_daily_usage(day,principal,requests) values(d,'requests',1)
 on conflict(day,principal) do update set requests=private.copilot_daily_usage.requests+1;
 insert into private.copilot_request_leases values(u,p_request_id,now()+interval '2 minutes',d);
 return jsonb_build_object('allowed',true);
end $$;

create function public.copilot_end_request(p_user uuid,p_request_id uuid,p_success boolean) returns void
language plpgsql security definer set search_path='' as $$
declare d date;
begin
 delete from private.copilot_request_leases where user_id=p_user and request_id=p_request_id returning day into d;
 if not found then return; end if;
 update private.copilot_daily_usage set successes=successes+case when p_success then 1 else 0 end,
 failures=failures+case when p_success then 0 else 1 end where day=d and principal='requests';
end
$$;

-- The caller reserves the maximum possible tokens before every external request.
-- A lease serializes each provider across serverless instances; expiry recovers crashed workers.
create function public.copilot_reserve_provider(p_user uuid,p_request_id uuid,p_provider text,p_tokens integer,p_index boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d date := (now() at time zone 'UTC')::date; s private.copilot_provider_limits%rowtype;
 r private.copilot_daily_usage%rowtype; lid uuid; retry timestamptz;
begin
 if p_tokens is null or p_tokens<1 or p_tokens>16900 or p_index is null then
   return jsonb_build_object('allowed',false);
 end if;
 perform 1 from private.copilot_budget_config where singleton for update;
 if not found then return jsonb_build_object('allowed',false); end if;
 if p_index then
   if p_provider <> 'gemini-embedding' or not exists(
     select 1 from private.copilot_index_leases l join public.knowledge_sources ks on ks.id=l.source_id
     where l.lease_id=p_request_id and l.expires_at>now() and ks.visibility='public'
       and ks.status not in ('revoked','deleted') and ks.embedding_model='gemini-embedding-001'
   ) then return jsonb_build_object('allowed',false); end if;
 else
   if not exists(select 1 from private.copilot_request_leases where user_id=p_user
     and request_id=p_request_id and expires_at>now()) then return jsonb_build_object('allowed',false); end if;
 end if;
 select * into s from private.copilot_provider_limits where provider=p_provider for update;
 if not found then return jsonb_build_object('allowed',false); end if;
 retry := greatest(s.cooldown_until,case when s.lease_until>now() then s.lease_until end);
 select * into r from private.copilot_daily_usage where day=d and principal=p_provider;
 if coalesce(r.requests,0)>=s.daily_requests or coalesce(r.tokens,0)+p_tokens>s.daily_tokens then
   retry := greatest(retry,((d+1)::timestamp at time zone 'UTC'));
 end if;
 if retry>now() then
   insert into private.copilot_daily_usage(day,principal,exhausted) values(d,p_provider,1)
   on conflict(day,principal) do update set exhausted=private.copilot_daily_usage.exhausted+1;
   return jsonb_build_object('allowed',false,'retryAt',retry);
 end if;
 lid := gen_random_uuid();
 update private.copilot_provider_limits set lease_id=lid,lease_until=now()+interval '30 seconds'
 where provider=p_provider;
 insert into private.copilot_daily_usage(day,principal,requests,tokens) values(d,p_provider,1,p_tokens)
 on conflict(day,principal) do update set requests=private.copilot_daily_usage.requests+1,
   tokens=private.copilot_daily_usage.tokens+p_tokens;
 return jsonb_build_object('allowed',true,'leaseId',lid);
end $$;

create function public.copilot_finish_provider(p_provider text,p_lease uuid,p_outcome text,p_delay integer)
returns void language plpgsql security definer set search_path='' as $$
declare s private.copilot_provider_limits%rowtype; d date := (now() at time zone 'UTC')::date;
begin
 if p_outcome is null or p_outcome not in ('success','temporary','quota','auth','failure') or p_delay is null then
   raise exception 'Invalid provider outcome';
 end if;
 select * into s from private.copilot_provider_limits where provider=p_provider and lease_id=p_lease for update;
 if not found then return; end if;
 update private.copilot_provider_limits set lease_id=null,lease_until=null,
   cooldown_until=case when p_outcome in ('temporary','quota','auth') then
     greatest(cooldown_until,now()+make_interval(secs=>least(604800,greatest(1,p_delay)))) else cooldown_until end
 where provider=p_provider;
 insert into private.copilot_daily_usage(day,principal,successes,failures)
 values(d,p_provider,case when p_outcome='success' then 1 else 0 end,case when p_outcome<>'success' then 1 else 0 end)
 on conflict(day,principal) do update set successes=private.copilot_daily_usage.successes+excluded.successes,
 failures=private.copilot_daily_usage.failures+excluded.failures;
end $$;

create function public.copilot_begin_index(p_source uuid,p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.knowledge_sources%rowtype; lid uuid;
begin
 if p_hash is null or p_hash !~ '^[a-f0-9]{64}$' then raise exception 'Invalid hash'; end if;
 select * into s from public.knowledge_sources where id=p_source for update;
 if not found or s.visibility<>'public' or s.status in ('revoked','deleted')
   or s.embedding_model<>'gemini-embedding-001' then return jsonb_build_object('status','unavailable'); end if;
 if s.content_sha256=p_hash and s.ingestion_status='ready' then return jsonb_build_object('status','unchanged'); end if;
 if exists(select 1 from private.copilot_index_leases where source_id=p_source and expires_at>now()) then
   return jsonb_build_object('status','busy'); end if;
 lid:=gen_random_uuid();
 insert into private.copilot_index_leases values(p_source,lid,now()+interval '30 minutes')
 on conflict(source_id) do update set lease_id=excluded.lease_id,expires_at=excluded.expires_at;
 return jsonb_build_object('status','ok','leaseId',lid);
end $$;
create function public.copilot_end_index(p_source uuid,p_lease uuid) returns void
language sql security definer set search_path='' as $$
 delete from private.copilot_index_leases where source_id=p_source and lease_id=p_lease
$$;

-- Cache entries contain only server-approved public answers and versioned chunk fingerprints.
create function private.copilot_cache_evidence_valid(p_evidence jsonb) returns boolean
language sql stable security definer set search_path='' as $$
 select case when jsonb_typeof(p_evidence) is distinct from 'array' then false
 when jsonb_array_length(p_evidence) not between 1 and 8 then false else
 not exists (
   select 1 from jsonb_array_elements(p_evidence) e
   where not exists(select 1 from public.knowledge_chunks c join public.knowledge_sources s on s.id=c.source_id
    where c.id::text=e->>'chunkId' and s.id::text=e->>'sourceId'
      and s.source_version::text=e->>'version' and c.source_version=s.source_version
      and encode(sha256(convert_to(c.content,'UTF8')),'hex')=e->>'hash' and s.visibility='public' and s.status='published'
      and s.ingestion_status='ready' and c.embedding_model=s.embedding_model)
 ) end
$$;
create function public.copilot_cache_get(p_key text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c private.copilot_public_cache%rowtype; d date:=(now() at time zone 'UTC')::date;
begin
 select * into c from private.copilot_public_cache where cache_key=p_key;
 if not found then return null; end if;
 if c.expires_at<=now() or not private.copilot_cache_evidence_valid(c.evidence) then
   delete from private.copilot_public_cache where cache_key=p_key; return null;
 end if;
 insert into private.copilot_daily_usage(day,principal,cache_hits) values(d,'cache',1)
 on conflict(day,principal) do update set cache_hits=private.copilot_daily_usage.cache_hits+1;
 return jsonb_build_object('answer',c.answer,'evidence',c.evidence);
end $$;
create function public.copilot_cache_put(p_key text,p_answer jsonb,p_evidence jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
 if p_key !~ '^[a-f0-9]{64}$' or not private.copilot_cache_evidence_valid(p_evidence)
 or jsonb_typeof(p_answer)<>'object' or length(p_answer::text)>16000 then return; end if;
 perform 1 from private.copilot_budget_config where singleton for update;
 if not found then return; end if;
 delete from private.copilot_public_cache where expires_at<=now() or cache_key=p_key;
 delete from private.copilot_public_cache where cache_key in
  (select cache_key from private.copilot_public_cache order by created_at desc offset 99);
 insert into private.copilot_public_cache values(p_key,p_answer,p_evidence,now()+interval '1 hour',now());
end $$;

create function public.copilot_usage_admin() returns jsonb
language plpgsql security definer set search_path='' as $$
declare d date:=(now() at time zone 'UTC')::date;
begin
 if not private.is_admin() then raise exception 'Admin MFA required' using errcode='42501'; end if;
 return jsonb_build_object('day',d,'usage',coalesce((select jsonb_agg(to_jsonb(u) order by principal)
   from private.copilot_daily_usage u where day=d),'[]'::jsonb),
   'providers',coalesce((select jsonb_agg(jsonb_build_object('provider',provider,'cooldownUntil',cooldown_until,
   'dailyRequests',daily_requests,'dailyTokens',daily_tokens) order by provider)
   from private.copilot_provider_limits),'[]'::jsonb));
end $$;

revoke all on function public.copilot_begin_request(uuid),public.copilot_end_request(uuid,uuid,boolean),
 public.copilot_reserve_provider(uuid,uuid,text,integer,boolean),public.copilot_finish_provider(text,uuid,text,integer),
 public.copilot_begin_index(uuid,text),public.copilot_end_index(uuid,uuid),private.copilot_cache_evidence_valid(jsonb),
 public.copilot_cache_get(text),public.copilot_cache_put(text,jsonb,jsonb),public.copilot_usage_admin()
 from public,anon,authenticated,service_role;
grant execute on function public.copilot_begin_request(uuid),public.copilot_usage_admin() to authenticated;
grant execute on function public.copilot_end_request(uuid,uuid,boolean),public.copilot_reserve_provider(uuid,uuid,text,integer,boolean),
 public.copilot_finish_provider(text,uuid,text,integer),public.copilot_begin_index(uuid,text),public.copilot_end_index(uuid,uuid),
 public.copilot_cache_get(text),public.copilot_cache_put(text,jsonb,jsonb) to service_role;
