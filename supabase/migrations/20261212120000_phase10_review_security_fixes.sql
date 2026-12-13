-- Phase 10 independent review corrections; apply after 20261212110000.
drop policy investor_owner_write on public.investor_profiles;
create policy investor_owner_insert on public.investor_profiles for insert to authenticated
 with check (user_id=auth.uid() and verified_at is null and exists(select 1 from public.profiles where user_id=auth.uid() and role='investor'));
create policy investor_owner_update on public.investor_profiles for update to authenticated
 using (user_id=auth.uid())
 with check (user_id=auth.uid() and exists(select 1 from public.profiles where user_id=auth.uid() and role='investor'));
-- Existing column grants and guard_immutable_fields protect verified_at on UPDATE.

drop policy mentor_owner_write on public.mentor_profiles;
create policy mentor_owner_insert on public.mentor_profiles for insert to authenticated
 with check (user_id=auth.uid() and verified_at is null and exists(select 1 from public.profiles where user_id=auth.uid() and role='mentor'));
create policy mentor_owner_update on public.mentor_profiles for update to authenticated
 using (user_id=auth.uid())
 with check (user_id=auth.uid() and exists(select 1 from public.profiles where user_id=auth.uid() and role='mentor'));
-- Existing column grants and guard_immutable_fields protect verified_at on UPDATE.

drop policy comments_public on public.comments;
create policy comments_public on public.comments for select to anon, authenticated using (
 author_id=auth.uid() or private.is_admin() or
 (status='published' and exists(select 1 from public.posts p where p.id=post_id and p.status='published'))
);
do $$ begin
 if not has_schema_privilege('anon','private','USAGE')
    or not has_function_privilege('anon','private.is_admin()','EXECUTE') then
  raise exception 'anon lacks private.is_admin access required by comments SELECT policy';
 end if;
end $$;

-- Invoker helper: returns a total boolean, including for NULL or unknown inputs.
create function private.valid_verification_target(p_requester uuid,p_type text,p_target uuid)
returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from public.profiles p where p.user_id=p_requester and (
 (p_type='startup' and p.role='founder' and p.onboarding_status='complete' and exists(select 1 from public.startups s where s.id=p_target and s.owner_id=p_requester)) or
 (p_type='investor' and p.role='investor' and p_target=p_requester and exists(select 1 from public.investor_profiles i where i.user_id=p_target)) or
 (p_type='mentor' and p.role='mentor' and p_target=p_requester and exists(select 1 from public.mentor_profiles m where m.user_id=p_target))));
$$;
revoke all on function private.valid_verification_target(uuid,text,uuid) from public,anon;
grant execute on function private.valid_verification_target(uuid,text,uuid) to authenticated;

create or replace function private.guard_verification_request_target()
returns trigger language plpgsql set search_path='' as $$
begin
 if current_user='authenticated' and (
 new.requester_id=auth.uid() and new.status='pending' and new.decided_by is null
 and private.valid_verification_target(new.requester_id,new.target_type,new.target_id)) is not true then
 raise exception 'new row violates row-level security policy for table "verification_requests"' using errcode='42501';
 end if;
 return new;
end $$;

-- SECURITY INVOKER makes current_user the actual executing role. Even an
-- accidental EXECUTE grant cannot elevate an API role to the function owner.
create or replace function private.provision_admin(p_user uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if current_user not in ('postgres','supabase_admin') then
 raise exception 'Trusted database operator required' using errcode='42501';
 end if;
 update public.profiles set role='admin' where user_id=p_user;
 if not found then raise exception 'Profile not found'; end if;
end $$;
revoke all on function private.provision_admin(uuid) from public,anon,authenticated,service_role;
grant execute on function private.provision_admin(uuid) to postgres,supabase_admin;
do $$ declare r text; begin
 if (select pg_get_userbyid(proowner) from pg_proc
     where oid='private.provision_admin(uuid)'::regprocedure)
       not in ('postgres','supabase_admin') then
 raise exception 'Provisioning function must be owned by a trusted database operator'; end if;
 if (select pg_get_userbyid(proowner) from pg_proc
     where oid='public.admin_resolve_case(text,uuid,text,text)'::regprocedure)
       not in ('postgres','supabase_admin') then
 raise exception 'Admin RPC must be owned by a trusted database operator'; end if;
 foreach r in array array['anon','authenticated','service_role'] loop
 if has_function_privilege(r,'private.provision_admin(uuid)','EXECUTE') then
 raise exception 'Inherited provisioning EXECUTE remains for %; review shared role grants',r;
 end if;
 end loop;
 if not has_function_privilege('postgres','private.provision_admin(uuid)','EXECUTE')
    or not has_function_privilege('supabase_admin','private.provision_admin(uuid)','EXECUTE') then
 raise exception 'Trusted operator lost provisioning EXECUTE'; end if;
 if not has_column_privilege('postgres','public.profiles','role','UPDATE')
    or not has_column_privilege('supabase_admin','public.profiles','role','UPDATE') then
 raise exception 'Trusted operator cannot update profile role'; end if;
 if exists(select 1 from pg_roles r cross join pg_class c
     where r.rolname in ('postgres','supabase_admin')
       and c.oid='public.profiles'::regclass
       and not r.rolsuper and not r.rolbypassrls
       and (c.relowner <> r.oid or c.relforcerowsecurity)) then
 raise exception 'Trusted operator cannot bypass profiles RLS for provisioning'; end if;
 if (select count(*) from pg_trigger t where t.tgrelid='public.profiles'::regclass
     and t.tgenabled <> 'D' and
     ((t.tgname='profile_role_guard' and t.tgfoid='private.guard_profile_role()'::regprocedure)
      or (t.tgname='guard_completed_profile_role' and t.tgfoid='private.guard_completed_profile_role()'::regprocedure)
      or (t.tgname='guard_immutable' and t.tgfoid='private.guard_immutable_fields()'::regprocedure))) <> 3 then
 raise exception 'Trusted profile role guard bindings are missing or disabled'; end if;
end $$;

create or replace function public.admin_resolve_case(
  p_case_type text,
  p_case_id uuid,
  p_decision text,
  p_reason text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_owner uuid;
  v_target_type text;
  v_target_id uuid;
  v_status text;
  v_action text;
  v_valid boolean;
begin
  if v_actor is null or not private.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_case_id is null or length(coalesce(p_reason,'')) not between 3 and 1200 then
    raise exception 'A case ID and a 3–1200 character decision reason are required' using errcode = '22023';
  end if;

  if p_case_type = 'verification' then
    if p_decision is null or p_decision not in ('approve','reject') then raise exception 'Invalid verification decision' using errcode='22023'; end if;
    select requester_id,target_type,target_id,status into v_owner,v_target_type,v_target_id,v_status
      from public.verification_requests where id=p_case_id for update;
    if not found or v_status <> 'pending' then raise exception 'Verification request is no longer pending' using errcode='55000'; end if;
    -- Lock the requester's role against concurrent operator changes.
    perform 1 from public.profiles where user_id=v_owner for share;
    -- Lock existing targets before validating; missing targets may only be rejected.
    if v_target_type='startup' then perform 1 from public.startups where id=v_target_id for update;
    elsif v_target_type='investor' then perform 1 from public.investor_profiles where user_id=v_target_id for update;
    elsif v_target_type='mentor' then perform 1 from public.mentor_profiles where user_id=v_target_id for update;
    end if;
    v_valid := private.valid_verification_target(v_owner,v_target_type,v_target_id);
    if not v_valid and p_decision='approve' then
      raise exception 'Verification target is missing or no longer authorized' using errcode='22023';
    end if;
    -- Invalid pending requests can be rejected with the same atomic audit and
    -- notification writes, without modifying an unrelated or missing target.
    if v_valid then
    if v_target_type = 'startup' then
      update public.startups set verified_at=case when p_decision='approve' then now() else null end, updated_at=now() where id=v_target_id;
    elsif v_target_type = 'investor' then
      update public.investor_profiles set verified_at=case when p_decision='approve' then now() else null end, updated_at=now() where user_id=v_target_id;
    elsif v_target_type = 'mentor' then
      update public.mentor_profiles set verified_at=case when p_decision='approve' then now() else null end, updated_at=now() where user_id=v_target_id;
    else
      raise exception 'Unsupported verification target type' using errcode='22023';
    end if;
    if not found then raise exception 'Verification target does not exist' using errcode='P0002'; end if;
    end if;
    update public.verification_requests set status=case when p_decision='approve' then 'approved' else 'rejected' end,
      decided_by=v_actor,decision_reason=p_reason,updated_at=now() where id=p_case_id;
    v_action := 'verification_' || p_decision;
  elsif p_case_type = 'report' then
    if p_decision is null or p_decision not in ('resolve','dismiss') then raise exception 'Invalid report decision' using errcode='22023'; end if;
    select reporter_id,target_type,target_id,status into v_owner,v_target_type,v_target_id,v_status
      from public.reports where id=p_case_id for update;
    if not found or v_status <> 'open' then raise exception 'Report is no longer open' using errcode='55000'; end if;
    if p_decision='resolve' then
      if v_target_type='startup' then update public.startups set status='suspended',updated_at=now() where id=v_target_id and status='published';
      elsif v_target_type='job' then update public.jobs set status='closed',updated_at=now() where id=v_target_id and status='published';
      elsif v_target_type='post' then update public.posts set status='removed',updated_at=now() where id=v_target_id and status='published';
      elsif v_target_type='comment' then update public.comments set status='removed',updated_at=now() where id=v_target_id and status='published';
      else raise exception 'Unsupported report target type' using errcode='22023'; end if;
      if not found then raise exception 'Reported content is missing or no longer active' using errcode='P0002'; end if;
    end if;
    update public.reports set status=case when p_decision='resolve' then 'resolved' else 'dismissed' end,
      moderator_id=v_actor,resolution=p_reason,updated_at=now() where id=p_case_id;
    v_action := 'report_' || p_decision;
  else
    raise exception 'Unsupported case type' using errcode='22023';
  end if;

  insert into public.audit_logs(actor_id,action,target_type,target_id,metadata)
    values(v_actor,v_action,p_case_type,p_case_id,jsonb_build_object('decision',p_decision,'reason',p_reason,'target_type',v_target_type,'target_id',v_target_id));
  insert into public.notifications(recipient_id,kind,entity_id,payload)
    values(v_owner,'admin_case_update',p_case_id,jsonb_build_object('case_type',p_case_type,'decision',p_decision,'reason',p_reason));
end;
$$;

revoke all on function public.admin_resolve_case(text,uuid,text,text) from public,anon;
grant execute on function public.admin_resolve_case(text,uuid,text,text) to authenticated;
