insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values
 ('avatars','avatars',true,2097152,array['image/jpeg','image/png','image/webp']),
 ('startup-logos','startup-logos',true,2097152,array['image/jpeg','image/png','image/webp']),
 ('pitch-decks','pitch-decks',false,20971520,array['application/pdf']),
 ('resumes','resumes',false,10485760,array['application/pdf']),
 ('community-attachments','community-attachments',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

-- Each object key starts with the uploader's auth UUID. Sensitive objects are never public.
create policy avatars_read on storage.objects for select to anon,authenticated using (bucket_id='avatars');
create policy avatars_insert on storage.objects for insert to authenticated with check (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy avatars_update on storage.objects for update to authenticated using (bucket_id='avatars' and owner_id=(select auth.uid())::text) with check (bucket_id='avatars' and owner_id=(select auth.uid())::text);
create policy logos_read on storage.objects for select to anon,authenticated using (bucket_id='startup-logos');
create policy logos_insert on storage.objects for insert to authenticated with check (bucket_id='startup-logos' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy logos_update on storage.objects for update to authenticated using (bucket_id='startup-logos' and owner_id=(select auth.uid())::text) with check (bucket_id='startup-logos' and owner_id=(select auth.uid())::text);
create policy decks_read on storage.objects for select to authenticated using (bucket_id='pitch-decks' and exists(select 1 from public.documents d where d.storage_key=name and d.kind='pitch_deck' and d.status='active' and private.can_read_document(d.id)));
create policy decks_insert on storage.objects for insert to authenticated with check (bucket_id='pitch-decks' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy resumes_read on storage.objects for select to authenticated using (bucket_id='resumes' and exists(select 1 from public.documents d where d.storage_key=name and d.kind='resume' and d.status='active' and (d.owner_id=(select auth.uid()) or exists(select 1 from public.applications a join public.jobs j on j.id=a.job_id where a.resume_document_id=d.id and private.owns_startup(j.startup_id)))));
create policy resumes_insert on storage.objects for insert to authenticated with check (bucket_id='resumes' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy attachments_read on storage.objects for select to authenticated using (bucket_id='community-attachments' and owner_id=(select auth.uid())::text);
create policy attachments_insert on storage.objects for insert to authenticated with check (bucket_id='community-attachments' and (storage.foldername(name))[1]=(select auth.uid())::text);
