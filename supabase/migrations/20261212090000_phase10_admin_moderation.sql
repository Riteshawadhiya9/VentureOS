-- Phase 10: transactional, audited admin decisions.
-- Existing records are preserved; only schema, privileges, and a narrow RPC change.

alter table public.startups add column if not exists verified_at timestamptz;

revoke update on public.reports, public.verification_requests from authenticated;
grant select on public.audit_logs to authenticated;
create policy audit_logs_admin_read on public.audit_logs
  for select to authenticated using (private.is_admin());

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
begin
  if v_actor is null or not private.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_case_id is null or length(coalesce(p_reason,'')) not between 3 and 1200 then
    raise exception 'A case ID and a 3–1200 character decision reason are required' using errcode = '22023';
  end if;

  if p_case_type = 'verification' then
    if p_decision not in ('approve','reject') then raise exception 'Invalid verification decision' using errcode='22023'; end if;
    select requester_id,target_type,target_id,status into v_owner,v_target_type,v_target_id,v_status
      from public.verification_requests where id=p_case_id for update;
    if not found or v_status <> 'pending' then raise exception 'Verification request is no longer pending' using errcode='55000'; end if;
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
    update public.verification_requests set status=case when p_decision='approve' then 'approved' else 'rejected' end,
      decided_by=v_actor,decision_reason=p_reason,updated_at=now() where id=p_case_id;
    v_action := 'verification_' || p_decision;
  elsif p_case_type = 'report' then
    if p_decision not in ('resolve','dismiss') then raise exception 'Invalid report decision' using errcode='22023'; end if;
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
