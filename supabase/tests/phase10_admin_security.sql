-- Run against VentureOS-Testing with the Supabase CLI or a privileged SQL session.
-- The transaction intentionally rolls back; it verifies baseline grants and a denied non-admin call.
do $$
begin
  if not (select relrowsecurity from pg_class where oid='public.audit_logs'::regclass) then
    raise exception 'audit_logs RLS is disabled';
  end if;
  if has_table_privilege('authenticated','public.reports','UPDATE') then
    raise exception 'authenticated users can directly update reports';
  end if;
  if has_table_privilege('authenticated','public.verification_requests','UPDATE') then
    raise exception 'authenticated users can directly update verification requests';
  end if;
  if has_function_privilege('anon','public.admin_resolve_case(text,uuid,text,text)','EXECUTE') then
    raise exception 'anon can execute admin_resolve_case';
  end if;
  if not has_function_privilege('authenticated','public.admin_resolve_case(text,uuid,text,text)','EXECUTE') then
    raise exception 'authenticated role is missing the protected RPC grant';
  end if;
  if not (select prosecdef from pg_proc where oid='public.admin_resolve_case(text,uuid,text,text)'::regprocedure) then
    raise exception 'admin_resolve_case is not SECURITY DEFINER';
  end if;
  if (select proconfig from pg_proc where oid='public.admin_resolve_case(text,uuid,text,text)'::regprocedure) is distinct from array['search_path=""'] then
    raise exception 'admin_resolve_case must pin an empty search_path';
  end if;
end $$;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
begin
  begin
    perform public.admin_resolve_case('report','00000000-0000-4000-8000-000000000002','dismiss','non-admin denial test');
    raise exception 'non-admin decision unexpectedly succeeded';
  exception when insufficient_privilege then
    null;
  end;
end $$;
rollback;
