-- Isolated PostgreSQL only. All fixtures and counters roll back.
begin;
create temporary table d21_results(test text primary key, passed boolean not null);
grant insert on d21_results to anon,authenticated,service_role;
create function pg_temp.d21_check(t text, ok boolean) returns void language plpgsql as $$
begin insert into d21_results values(t,coalesce(ok,false)); end $$;
create temporary table d21_ids(label text primary key,id uuid default gen_random_uuid());
grant select on d21_ids to anon,authenticated,service_role;
grant insert on d21_ids to service_role;
insert into d21_ids(label) values ('user'),('other'),('admin'),('factor'),('session'),('source'),('chunk'),('request'),('other_request');
insert into auth.users(id,email,email_confirmed_at)
 select id,id::text||'@d21.example',now() from d21_ids where label in ('user','other','admin');
update public.profiles p set role=case when i.label='admin' then 'admin' else 'talent' end,
 name='Synthetic '||i.label,onboarding_status='complete'
 from d21_ids i where p.user_id=i.id and i.label in ('user','other','admin');
insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at)
 select f.id,a.id,'totp','verified',now(),now() from d21_ids f,d21_ids a where f.label='factor' and a.label='admin';
insert into auth.sessions(id,user_id,factor_id,aal)
 select s.id,a.id,f.id,'aal2' from d21_ids s,d21_ids a,d21_ids f
 where s.label='session' and a.label='admin' and f.label='factor';
insert into private.admin_mfa_factors(user_id,factor_id)
 select a.id,f.id from d21_ids a,d21_ids f where a.label='admin' and f.label='factor';
update private.copilot_budget_config set user_daily=2,admin_daily=3,global_daily=4,active_requests=2;
select pg_temp.d21_check('anon cannot begin',not has_function_privilege('anon','public.copilot_begin_request(uuid)','EXECUTE'));
select pg_temp.d21_check('authenticated cannot reserve provider',not has_function_privilege('authenticated','public.copilot_reserve_provider(uuid,uuid,text,integer,boolean)','EXECUTE'));
select pg_temp.d21_check('authenticated cannot finish provider',not has_function_privilege('authenticated','public.copilot_finish_provider(text,uuid,text,integer)','EXECUTE'));
select pg_temp.d21_check('authenticated cannot write cache',not has_function_privilege('authenticated','public.copilot_cache_put(text,jsonb,jsonb)','EXECUTE'));
select pg_temp.d21_check('authenticated cannot read private counters',not has_table_privilege('authenticated','private.copilot_daily_usage','SELECT'));
select pg_temp.d21_check('service cannot read private counters',not has_table_privilege('service_role','private.copilot_daily_usage','SELECT'));
select pg_temp.d21_check('all quota tables have RLS',(
 select count(*)=7 and bool_and(c.relrowsecurity) from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='private' and c.relname in ('copilot_budget_config','copilot_daily_usage','copilot_user_usage',
 'copilot_request_leases','copilot_provider_limits','copilot_index_leases','copilot_public_cache')));
select pg_temp.d21_check('quota definer functions have trusted owners and empty search paths',(
 select count(*)=10 and bool_and(p.prosecdef and pg_get_userbyid(p.proowner) in ('postgres','supabase_admin')
   and exists(select 1 from unnest(p.proconfig) setting where setting in ('search_path=','search_path=""')))
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where (n.nspname='public' and p.proname in ('copilot_begin_request','copilot_end_request',
 'copilot_reserve_provider','copilot_finish_provider','copilot_begin_index','copilot_end_index',
 'copilot_cache_get','copilot_cache_put','copilot_usage_admin'))
 or (n.nspname='private' and p.proname='copilot_cache_evidence_valid')));
select pg_temp.d21_check('anonymous cannot execute quota RPCs',(
 select bool_and(not has_function_privilege('anon',p.oid,'EXECUTE')) from pg_proc p
 join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in
 ('copilot_begin_request','copilot_end_request','copilot_reserve_provider','copilot_finish_provider',
 'copilot_begin_index','copilot_end_index','copilot_cache_get','copilot_cache_put','copilot_usage_admin')));
set local role authenticated;
select set_config('request.jwt.claim.sub',(select id::text from d21_ids where label='user'),true);
select set_config('request.jwt.claims','{"aal":"aal1","role":"authenticated"}',true);
select pg_temp.d21_check('member reserves', (public.copilot_begin_request((select id from d21_ids where label='request'))->>'allowed')::boolean);
select pg_temp.d21_check('same user concurrent request blocked',not (public.copilot_begin_request(gen_random_uuid())->>'allowed')::boolean);
do $$ declare blocked boolean:=false; begin
 begin perform public.copilot_usage_admin(); exception when insufficient_privilege then blocked:=true; end;
 perform pg_temp.d21_check('ordinary user cannot monitor',blocked);
end $$;
reset role;
select public.copilot_end_request((select id from d21_ids where label='user'),(select id from d21_ids where label='request'),true);
set local role authenticated;
select pg_temp.d21_check('second request allowed',(public.copilot_begin_request(gen_random_uuid())->>'allowed')::boolean);
reset role;
delete from private.copilot_request_leases;
set local role authenticated;
select pg_temp.d21_check('user daily limit enforced',not (public.copilot_begin_request(gen_random_uuid())->>'allowed')::boolean);
select set_config('request.jwt.claim.sub',(select id::text from d21_ids where label='admin'),true);
select pg_temp.d21_check('admin aal1 cannot monitor',not private.is_admin());
do $$ declare blocked boolean:=false; begin
 begin perform public.copilot_usage_admin(); exception when insufficient_privilege then blocked:=true; end;
 perform pg_temp.d21_check('admin aal1 monitoring denied',blocked);
end $$;
select set_config('request.jwt.claims',jsonb_build_object('aal','aal2','role','authenticated','session_id',(select id from d21_ids where label='session'))::text,true);
select pg_temp.d21_check('approved admin can monitor',public.copilot_usage_admin()->>'day' is not null);
select pg_temp.d21_check('admin request allowed',(public.copilot_begin_request((select id from d21_ids where label='request'))->>'allowed')::boolean);
reset role;
set local role service_role;
do $$ declare r jsonb; begin
 r:=public.copilot_reserve_provider((select id from d21_ids where label='admin'),(select id from d21_ids where label='request'),'gemini',100,false);
 perform pg_temp.d21_check('provider reserved',(r->>'allowed')::boolean);
 perform pg_temp.d21_check('provider lease excludes concurrent calls',not (public.copilot_reserve_provider((select id from d21_ids where label='admin'),(select id from d21_ids where label='request'),'gemini',100,false)->>'allowed')::boolean);
 perform public.copilot_finish_provider('gemini',(r->>'leaseId')::uuid,'quota',120);
 perform pg_temp.d21_check('quota cooldown enforced',not (public.copilot_reserve_provider((select id from d21_ids where label='admin'),(select id from d21_ids where label='request'),'gemini',100,false)->>'allowed')::boolean);
 perform pg_temp.d21_check('unknown provider rejected',not (public.copilot_reserve_provider((select id from d21_ids where label='admin'),(select id from d21_ids where label='request'),'paid',100,false)->>'allowed')::boolean);
 perform pg_temp.d21_check('oversize token reservation denied',not (public.copilot_reserve_provider((select id from d21_ids where label='admin'),(select id from d21_ids where label='request'),'groq',16901,false)->>'allowed')::boolean);
 perform pg_temp.d21_check('index lease required',not (public.copilot_reserve_provider(null,gen_random_uuid(),'gemini-embedding',100,true)->>'allowed')::boolean);
end $$;
reset role;
update private.copilot_provider_limits set cooldown_until=now()-interval '1 second' where provider='gemini';
set local role service_role;
select pg_temp.d21_check('provider recovers after cooldown',(public.copilot_reserve_provider((select id from d21_ids where label='admin'),(select id from d21_ids where label='request'),'gemini',100,false)->>'allowed')::boolean);
reset role;
select pg_temp.d21_check('provider tokens reserved',(select tokens=200 and requests=2 from private.copilot_daily_usage where principal='gemini'));
select pg_temp.d21_check('quota outcome recorded',(select failures=1 from private.copilot_daily_usage where principal='gemini'));
update private.copilot_provider_limits set daily_requests=1 where provider='gemini-embedding';
set local role service_role;
do $$ declare r jsonb; begin
 r:=public.copilot_reserve_provider((select id from d21_ids where label='admin'),(select id from d21_ids where label='request'),'gemini-embedding',100,false);
 perform pg_temp.d21_check('embedding reserved',(r->>'allowed')::boolean);
 perform public.copilot_finish_provider('gemini-embedding',(r->>'leaseId')::uuid,'success',1);
 perform pg_temp.d21_check('embedding budget independent and enforced',not (public.copilot_reserve_provider((select id from d21_ids where label='admin'),(select id from d21_ids where label='request'),'gemini-embedding',100,false)->>'allowed')::boolean);
end $$;
reset role;
insert into public.knowledge_sources(id,title,source_kind,visibility,status,ingestion_status,created_by)
 select s.id,'Synthetic public','platform_public','public','published','ready',a.id
 from d21_ids s,d21_ids a where s.label='source' and a.label='admin';
insert into public.knowledge_chunks(id,source_id,source_version,chunk_index,start_offset,end_offset,content,embedding)
 select c.id,s.id,1,0,0,14,'Public fixture',array_fill(1::real,array[768])::extensions.vector(768)
 from d21_ids c,d21_ids s where c.label='chunk' and s.label='source';
set local role service_role;
do $$ declare r jsonb; begin
 r:=public.copilot_begin_index((select id from d21_ids where label='source'),repeat('a',64));
 perform pg_temp.d21_check('index lease acquired',r->>'status'='ok');
 insert into d21_ids values('index_lease',(r->>'leaseId')::uuid);
end $$;
reset role;
update public.knowledge_sources set content_sha256=repeat('a',64) where id=(select id from d21_ids where label='source');
set local role service_role;
select pg_temp.d21_check('unchanged hash avoids reindex',public.copilot_begin_index((select id from d21_ids where label='source'),repeat('a',64))->>'status'='unchanged');
do $$ declare e jsonb; begin
 select jsonb_build_array(jsonb_build_object('chunkId',c.id,'sourceId',s.id,'version',1,'hash',encode(sha256(convert_to('Public fixture','UTF8')),'hex')))
 into e from d21_ids c,d21_ids s where c.label='chunk' and s.label='source';
 perform public.copilot_cache_put(repeat('b',64),'{"answer":"Public answer","citations":[]}',e);
 perform pg_temp.d21_check('public cache stored',public.copilot_cache_get(repeat('b',64)) is not null);
 perform public.copilot_cache_put(repeat('c',64),'{"answer":"Invalid","citations":[]}',
   jsonb_set(e,'{0,hash}',to_jsonb(repeat('0',64))));
 perform pg_temp.d21_check('mismatched content fingerprint cannot be cached',public.copilot_cache_get(repeat('c',64)) is null);
end $$;
reset role;
update public.knowledge_sources set status='revoked' where id=(select id from d21_ids where label='source');
set local role service_role;
select pg_temp.d21_check('revoked cache invalidated',public.copilot_cache_get(repeat('b',64)) is null);
select pg_temp.d21_check('revoked source cannot reserve embeddings',not
 (public.copilot_reserve_provider(null,(select id from d21_ids where label='index_lease'),'gemini-embedding',100,true)->>'allowed')::boolean);
reset role;
update private.copilot_budget_config set global_daily=3;
delete from private.copilot_request_leases;
set local role authenticated;
select set_config('request.jwt.claim.sub',(select id::text from d21_ids where label='other'),true);
select pg_temp.d21_check('global limit applies to other accounts',not (public.copilot_begin_request(gen_random_uuid())->>'allowed')::boolean);
reset role;
delete from private.copilot_budget_config;
set local role authenticated;
select pg_temp.d21_check('missing budget configuration denies requests',not
 (public.copilot_begin_request(gen_random_uuid())->>'allowed')::boolean);
reset role;
set local role service_role;
select pg_temp.d21_check('missing budget configuration denies provider reservations',not
 (public.copilot_reserve_provider((select id from d21_ids where label='admin'),
 (select id from d21_ids where label='request'),'groq',10,false)->>'allowed')::boolean);
reset role;
select count(*) filter(where passed) pass_count,count(*) filter(where not passed) fail_count from d21_results;
select * from d21_results where not passed order by test;
rollback;
