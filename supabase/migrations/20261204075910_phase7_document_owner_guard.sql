-- Qualify both sides of the owner comparison in the document insert policy.
-- Without qualification, the inner owner_id resolves to the startup row itself.
drop policy documents_insert on public.documents;
create policy documents_insert on public.documents for insert to authenticated
with check (
  documents.owner_id = (select auth.uid()) and documents.status = 'active' and (
    (documents.kind = 'resume' and documents.startup_id is null and documents.storage_key like documents.owner_id::text || '/%')
    or (documents.kind = 'pitch_deck' and documents.startup_id is not null and documents.mime_type = 'application/pdf'
      and documents.storage_key like documents.owner_id::text || '/' || documents.startup_id::text || '/%.pdf'
      and exists (select 1 from public.profiles p where p.user_id = documents.owner_id and p.role = 'founder' and p.onboarding_status = 'complete')
      and exists (select 1 from public.startups s where s.id = documents.startup_id and s.owner_id = documents.owner_id and s.status in ('draft','published')))
  )
);
