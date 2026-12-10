-- Phase 8: recruitment rules. Existing rows and private files are retained.
alter table public.jobs add constraint jobs_title_length check (length(btrim(title)) between 3 and 160);
alter table public.jobs add constraint jobs_description_length check (length(btrim(description)) between 30 and 10000);
alter table public.jobs add constraint jobs_employment_type_allowed check (employment_type in ('full_time','part_time','internship','contract'));
alter table public.jobs add constraint jobs_location_length check (location is null or length(location) <= 120);
alter table public.jobs add constraint jobs_skills_limit check (cardinality(skills) <= 20);
alter table public.applications add constraint applications_cover_note_length check (cover_note is null or length(cover_note) <= 3000);
create index if not exists applications_job_time on public.applications(job_id,created_at desc);

drop policy jobs_read on public.jobs;
create policy jobs_read on public.jobs for select to anon,authenticated using (
  private.owns_startup(startup_id) or (status='published' and exists (
    select 1 from public.startups s where s.id=startup_id and s.status='published')));
drop policy jobs_insert on public.jobs;
create policy jobs_insert on public.jobs for insert to authenticated with check (
  creator_id=(select auth.uid()) and status='draft' and private.owns_startup(startup_id)
  and exists (select 1 from public.profiles p where p.user_id=(select auth.uid()) and p.role='founder' and p.onboarding_status='complete')
  and exists (select 1 from public.startups s where s.id=startup_id and s.status in ('draft','published')));
drop policy jobs_update on public.jobs;
create policy jobs_update on public.jobs for update to authenticated
using (private.owns_startup(startup_id) and exists (select 1 from public.profiles p where p.user_id=(select auth.uid()) and p.role='founder' and p.onboarding_status='complete'))
with check (private.owns_startup(startup_id) and (status <> 'published' or exists (
  select 1 from public.startups s where s.id=startup_id and s.status='published')));

create function private.guard_job_transition() returns trigger language plpgsql set search_path='' as $$
begin
  if old.status='closed' and new.status <> 'closed' then raise exception 'Closed job cannot be reopened'; end if;
  if new.status='published' and not exists (
    select 1 from public.startups s where s.id=new.startup_id and s.status='published') then
    raise exception 'Publish the startup before publishing its job';
  end if;
  return new;
end $$;
create trigger guard_job_transition before update on public.jobs
for each row execute function private.guard_job_transition();
revoke all on function private.guard_job_transition() from public,anon,authenticated;

-- A job and its startup are locked while an application is accepted. Closing
-- either listing cannot race an accepted application.
create function private.guard_job_application() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if (select auth.uid()) is null or new.talent_id <> (select auth.uid()) or new.status <> 'submitted'
    or not exists (select 1 from public.profiles p where p.user_id=new.talent_id and p.role='talent' and p.onboarding_status='complete')
    or new.resume_document_id is null or not exists (
      select 1 from public.documents d where d.id=new.resume_document_id and d.owner_id=new.talent_id
        and d.kind='resume' and d.status='active') then
    raise exception 'A completed Talent profile and owned active resume are required';
  end if;
  perform 1 from public.jobs j join public.startups s on s.id=j.startup_id
    where j.id=new.job_id and j.status='published' and s.status='published' for share of j,s;
  if not found then raise exception 'This job is not accepting applications'; end if;
  return new;
end $$;
create trigger guard_job_application before insert on public.applications
for each row execute function private.guard_job_application();
revoke all on function private.guard_job_application() from public,anon,authenticated;

drop policy applications_insert on public.applications;
create policy applications_insert on public.applications for insert to authenticated with check (
  talent_id=(select auth.uid()) and status='submitted' and resume_document_id is not null
  and exists (select 1 from public.profiles p where p.user_id=(select auth.uid()) and p.role='talent' and p.onboarding_status='complete')
  and exists (select 1 from public.documents d where d.id=resume_document_id and d.owner_id=(select auth.uid()) and d.kind='resume' and d.status='active')
  and exists (select 1 from public.jobs j join public.startups s on s.id=j.startup_id
    where j.id=job_id and j.status='published' and s.status='published'));
drop policy applications_update on public.applications;
revoke update on public.applications from authenticated;
grant update(status) on public.applications to authenticated;
create policy applications_founder_update on public.applications for update to authenticated
using (exists (select 1 from public.jobs j where j.id=job_id and private.owns_startup(j.startup_id)))
with check (exists (select 1 from public.jobs j where j.id=job_id and private.owns_startup(j.startup_id)));
create function private.guard_application_transition() returns trigger language plpgsql set search_path='' as $$
begin
  if old.status in ('rejected','withdrawn') and new.status <> old.status then
    raise exception 'Final application status cannot be changed';
  end if;
  if new.status not in ('submitted','reviewing','shortlisted','rejected')
    or (new.status='submitted' and old.status <> 'submitted') then
    raise exception 'Invalid application status transition';
  end if;
  return new;
end $$;
create trigger guard_application_transition before update on public.applications
for each row execute function private.guard_application_transition();
revoke all on function private.guard_application_transition() from public,anon,authenticated;

-- Resume metadata remains private to its owner or to a Founder with an
-- application referring to that active resume. Pitch-deck rules are unchanged.
create or replace function private.can_read_document(p_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (select 1 from public.documents d where d.id=p_id and (
    d.owner_id=(select auth.uid())
    or (d.kind='pitch_deck' and d.status='active'
      and exists (select 1 from public.startups s where s.id=d.startup_id and s.status='published')
      and exists (select 1 from public.profiles p where p.user_id=(select auth.uid()) and p.role='investor' and p.onboarding_status='complete')
      and exists (select 1 from public.document_access a where a.document_id=d.id and a.requester_id=(select auth.uid()) and a.status='approved' and a.expires_at>now()))
    or (d.kind='resume' and d.status='active' and exists (
      select 1 from public.applications a join public.jobs j on j.id=a.job_id join public.startups s on s.id=j.startup_id
      where a.resume_document_id=d.id and a.status <> 'withdrawn' and s.owner_id=(select auth.uid())
        and exists (select 1 from public.profiles p where p.user_id=s.owner_id and p.role='founder' and p.onboarding_status='complete')))
  ))
$$;

drop policy documents_insert on public.documents;
create policy documents_insert on public.documents for insert to authenticated with check (
  owner_id=(select auth.uid()) and status='active' and (
    (kind='resume' and startup_id is null and mime_type='application/pdf' and size_bytes<=10485760
      and storage_key like owner_id::text || '/%.pdf'
      and exists (select 1 from public.profiles p where p.user_id=owner_id and p.role='talent' and p.onboarding_status='complete'))
    or (kind='pitch_deck' and startup_id is not null and mime_type='application/pdf'
      and storage_key like owner_id::text || '/' || startup_id::text || '/%.pdf'
      and exists (select 1 from public.profiles p where p.user_id=owner_id and p.role='founder' and p.onboarding_status='complete')
      and exists (select 1 from public.startups s where s.id=startup_id and s.owner_id=owner_id and s.status in ('draft','published')))
  ));
create function private.guard_resume_document() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' and new.kind='resume' then
    if not exists (select 1 from storage.objects o where o.bucket_id='resumes' and o.name=new.storage_key
      and o.owner_id=new.owner_id::text) then raise exception 'Private resume upload not found'; end if;
  elsif tg_op='UPDATE' and old.kind='resume' then
    if old.status='revoked' and new.status <> 'revoked' then raise exception 'Revoked resume cannot be reactivated'; end if;
    if new.status='revoked' and old.status='active' and exists (
      select 1 from public.applications a where a.resume_document_id=old.id) then
      raise exception 'A submitted application still references this resume';
    end if;
  end if;
  return new;
end $$;
create trigger guard_resume_document before insert or update on public.documents
for each row execute function private.guard_resume_document();
revoke all on function private.guard_resume_document() from public,anon,authenticated;

drop policy resumes_read on storage.objects;
create policy resumes_read on storage.objects for select to authenticated using (
  bucket_id='resumes' and exists (select 1 from public.documents d where d.storage_key=storage.objects.name
    and d.kind='resume' and d.status='active' and private.can_read_document(d.id)));
create policy resumes_owner_read on storage.objects for select to authenticated using (
  bucket_id='resumes' and owner_id=(select auth.uid())::text);
drop policy resumes_insert on storage.objects;
create policy resumes_insert on storage.objects for insert to authenticated with check (
  bucket_id='resumes' and owner_id=(select auth.uid())::text
  and (storage.foldername(name))[1]=(select auth.uid())::text
  and name like (select auth.uid())::text || '/%.pdf'
  and exists (select 1 from public.profiles p where p.user_id=(select auth.uid()) and p.role='talent' and p.onboarding_status='complete'));
create policy resumes_delete on storage.objects for delete to authenticated using (
  bucket_id='resumes' and owner_id=(select auth.uid())::text
  and not exists (select 1 from public.documents d where d.storage_key=storage.objects.name and d.status='active'));
