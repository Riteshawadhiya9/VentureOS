-- Match the server's completed-Founder requirement at the database boundary.
drop policy startup_insert on public.startups;
create policy startup_insert on public.startups for insert to authenticated
  with check (owner_id=(select auth.uid()) and status='draft'
    and exists(select 1 from public.profiles
      where user_id=(select auth.uid()) and role='founder' and onboarding_status='complete'));

-- Logo objects must belong to an existing startup owned by the uploader.
drop policy logos_insert on storage.objects;
create policy logos_insert on storage.objects for insert to authenticated
  with check (bucket_id='startup-logos'
    and (storage.foldername(name))[1]=(select auth.uid())::text
    and exists(select 1 from public.startups s
      where s.id::text=(storage.foldername(name))[2]
        and s.owner_id=(select auth.uid()) and s.status in ('draft','published')));
