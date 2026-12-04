-- Refuse to install the uniqueness guard if historical duplicates require manual review.
do $$ begin
  if exists (select 1 from public.documents where kind = 'pitch_deck' and status = 'active'
    group by startup_id having count(*) > 1) then
    raise exception 'Resolve duplicate active pitch decks before applying this migration';
  end if;
end $$;

create unique index documents_one_active_pitch_deck_per_startup
on public.documents(startup_id) where kind = 'pitch_deck' and status = 'active';

-- PostgREST executes this function in one transaction. Locking the startup row
-- serializes simultaneous requests, while the unique index also guards direct writes.
create function public.replace_pitch_deck(
  p_startup_id uuid, p_expected_document_id uuid, p_new_document_id uuid,
  p_storage_key text, p_size_bytes bigint
) returns text language plpgsql security definer set search_path = '' as $$
declare v_current public.documents%rowtype;
begin
  if (select auth.uid()) is null or not exists (
    select 1 from public.profiles p where p.user_id = (select auth.uid())
      and p.role = 'founder' and p.onboarding_status = 'complete'
  ) then raise exception 'Founder onboarding required'; end if;
  perform 1 from public.startups s where s.id = p_startup_id
    and s.owner_id = (select auth.uid()) and s.status in ('draft','published') for update;
  if not found then raise exception 'Startup unavailable'; end if;
  if p_new_document_id is null or p_size_bytes not between 1 and 20971520
    or p_storage_key is null or p_storage_key not like (select auth.uid())::text || '/' || p_startup_id::text || '/%.pdf'
  then raise exception 'Invalid deck metadata'; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'pitch-decks'
    and o.name = p_storage_key and o.owner_id = (select auth.uid())::text) then
    raise exception 'Private file upload not found';
  end if;

  select * into v_current from public.documents d where d.startup_id = p_startup_id
    and d.kind = 'pitch_deck' and d.status = 'active' for update;
  if v_current.id is distinct from p_expected_document_id
    or (v_current.id is not null and v_current.owner_id <> (select auth.uid())) then
    raise exception 'Active deck changed; refresh before uploading';
  end if;
  if v_current.id is not null then
    update public.documents set status = 'revoked' where id = v_current.id;
  end if;
  insert into public.documents(id,owner_id,startup_id,kind,storage_key,mime_type,size_bytes,status)
    values (p_new_document_id,(select auth.uid()),p_startup_id,'pitch_deck',p_storage_key,'application/pdf',p_size_bytes,'active');
  return v_current.storage_key;
end $$;
revoke all on function public.replace_pitch_deck(uuid,uuid,uuid,text,bigint) from public, anon, authenticated;
grant execute on function public.replace_pitch_deck(uuid,uuid,uuid,text,bigint) to authenticated;
