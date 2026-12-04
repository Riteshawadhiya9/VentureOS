-- In nested subqueries, bare `name` resolves to public.startups.name.
-- Bind the storage object path explicitly in both logo policies.
drop policy logos_insert on storage.objects;
create policy logos_insert on storage.objects for insert to authenticated
  with check (bucket_id='startup-logos'
    and (storage.foldername(storage.objects.name))[1]=(select auth.uid())::text
    and exists(select 1 from public.startups s
      where s.id::text=(storage.foldername(storage.objects.name))[2]
        and s.owner_id=(select auth.uid()) and s.status in ('draft','published')));

drop policy logos_read on storage.objects;
create policy logos_read on storage.objects for select to anon,authenticated
  using (bucket_id='startup-logos' and (
    (storage.foldername(storage.objects.name))[1]=(select auth.uid())::text
    or exists(select 1 from public.startups s
      where s.logo_path=storage.objects.name and s.status='published')
  ));
