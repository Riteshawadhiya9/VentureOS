-- Phase 5: public startup records with private draft data and logos.
alter table public.startups
  add column tagline text check (tagline is null or length(tagline) <= 160),
  add column website text check (website is null or (length(website) <= 500 and website ~ '^https://[^[:space:]]+$')),
  add column team_size integer check (team_size is null or team_size between 1 and 100000);

grant update(tagline,website,team_size) on public.startups to authenticated;

drop policy startup_update on public.startups;
create policy startup_update on public.startups for update to authenticated
  using (owner_id=(select auth.uid()) and status in ('draft','published')
    and exists(select 1 from public.profiles where user_id=(select auth.uid()) and role='founder' and onboarding_status='complete'))
  with check (owner_id=(select auth.uid()) and status in ('draft','published')
    and exists(select 1 from public.profiles where user_id=(select auth.uid()) and role='founder' and onboarding_status='complete'));

-- The logo bucket was previously public. A private bucket prevents a known
-- draft-logo URL from bypassing the row-level listing policy.
update storage.buckets set public=false where id='startup-logos';
drop policy logos_read on storage.objects;
create policy logos_read on storage.objects for select to anon,authenticated
  using (bucket_id='startup-logos' and (
    (storage.foldername(name))[1]=(select auth.uid())::text
    or exists(select 1 from public.startups s where s.logo_path=name and s.status='published')
  ));
create policy logos_delete on storage.objects for delete to authenticated
  using (bucket_id='startup-logos' and owner_id=(select auth.uid())::text
    and (storage.foldername(name))[1]=(select auth.uid())::text);
