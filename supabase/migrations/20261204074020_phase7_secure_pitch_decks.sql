-- Phase 7: narrow private pitch-deck discovery and harden document access.
-- Existing rows and unrelated buckets remain unchanged.

create or replace function private.can_read_document(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.documents d
    where d.id = p_id and (
      d.owner_id = (select auth.uid())
      or (
        d.kind = 'pitch_deck' and d.status = 'active'
        and exists (select 1 from public.startups s where s.id = d.startup_id and s.status = 'published')
        and exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.role = 'investor' and p.onboarding_status = 'complete')
        and exists (select 1 from public.document_access a where a.document_id = d.id and a.requester_id = (select auth.uid()) and a.status = 'approved' and a.expires_at > now())
      )
    )
  )
$$;

drop policy documents_read on public.documents;
create policy documents_read on public.documents for select to authenticated
using (private.can_read_document(id));

drop policy documents_insert on public.documents;
create policy documents_insert on public.documents for insert to authenticated
with check (
  owner_id = (select auth.uid()) and status = 'active' and (
    (kind = 'resume' and startup_id is null and storage_key like owner_id::text || '/%')
    or (kind = 'pitch_deck' and startup_id is not null and mime_type = 'application/pdf'
      and storage_key like owner_id::text || '/' || startup_id::text || '/%.pdf'
      and exists (select 1 from public.profiles p where p.user_id = owner_id and p.role = 'founder' and p.onboarding_status = 'complete')
      and exists (select 1 from public.startups s where s.id = startup_id and s.owner_id = owner_id and s.status in ('draft','published')))
  )
);

create function private.guard_pitch_deck_status() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.kind = 'pitch_deck' or new.kind = 'pitch_deck' then
    if row(old.id, old.owner_id, old.startup_id, old.kind, old.storage_key, old.mime_type, old.size_bytes, old.created_at)
       is distinct from
       row(new.id, new.owner_id, new.startup_id, new.kind, new.storage_key, new.mime_type, new.size_bytes, new.created_at)
       and current_user not in ('postgres','supabase_admin') then
      raise exception 'Deck identity and file metadata are immutable';
    end if;
  end if;
  if old.kind = 'pitch_deck' and old.status = 'revoked' and new.status <> 'revoked'
    and current_user not in ('postgres','supabase_admin') then
    raise exception 'Revoked deck cannot be reactivated';
  end if;
  return new;
end $$;
create trigger guard_pitch_deck_status before update on public.documents
for each row execute function private.guard_pitch_deck_status();
revoke all on function private.guard_pitch_deck_status() from public, anon, authenticated;

-- Investors request through a checked RPC rather than receiving a direct table INSERT grant.
drop policy access_request on public.document_access;
revoke insert on public.document_access from authenticated;
revoke update on public.document_access from authenticated;
grant update(status, decided_by, expires_at) on public.document_access to authenticated;

drop policy access_owner_decide on public.document_access;
create policy access_owner_decide on public.document_access for update to authenticated
using (exists (select 1 from public.documents d where d.id = document_id and d.owner_id = (select auth.uid()) and d.kind = 'pitch_deck'))
with check (decided_by = (select auth.uid()) and status in ('approved','denied','revoked'));

create function private.guard_deck_access() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.document_id <> old.document_id or new.requester_id <> old.requester_id then
    raise exception 'Protected deck request identity';
  end if;
  if current_user in ('postgres','supabase_admin') then return new; end if;
  if not exists (select 1 from public.documents d where d.id = old.document_id and d.owner_id = (select auth.uid()) and d.kind = 'pitch_deck' and d.status = 'active') then
    raise exception 'Only the active deck owner can decide access';
  end if;
  if not (
    (old.status = 'pending' and new.status in ('approved','denied'))
    or (old.status = 'approved' and new.status = 'revoked')
  ) or new.decided_by is distinct from (select auth.uid()) then
    raise exception 'Invalid deck access transition';
  end if;
  if new.status = 'approved' and (new.expires_at is null or new.expires_at <= now() or new.expires_at > now() + interval '30 days') then
    raise exception 'Approval must have a future expiry within 30 days';
  end if;
  if new.status in ('denied','revoked') and new.expires_at is not null then
    raise exception 'Inactive access cannot have an expiry';
  end if;
  return new;
end $$;
create trigger guard_deck_access before update on public.document_access
for each row execute function private.guard_deck_access();
revoke all on function private.guard_deck_access() from public, anon, authenticated;

-- Only the minimal deck ID and the caller's state cross this API boundary.
create function public.get_requestable_pitch_deck(p_startup_id uuid)
returns table(document_id uuid, request_status text)
language sql stable security definer set search_path = '' as $$
  select d.id,
    case when a.status = 'approved' and a.expires_at <= now() then 'expired'
         else coalesce(a.status, 'available') end
  from public.documents d
  join public.startups s on s.id = d.startup_id
  left join public.document_access a on a.document_id = d.id and a.requester_id = (select auth.uid())
  where d.startup_id = p_startup_id and d.kind = 'pitch_deck' and d.status = 'active' and s.status = 'published'
    and exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.role = 'investor' and p.onboarding_status = 'complete')
  order by d.created_at desc, d.id desc limit 1
$$;
revoke all on function public.get_requestable_pitch_deck(uuid) from public, anon, authenticated;
grant execute on function public.get_requestable_pitch_deck(uuid) to authenticated;

create function public.request_pitch_deck_access(p_startup_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_document_id uuid; v_status text;
begin
  if (select auth.uid()) is null or not exists (
    select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.role = 'investor' and p.onboarding_status = 'complete'
  ) then raise exception 'Investor onboarding required'; end if;
  select d.id into v_document_id from public.documents d
    join public.startups s on s.id = d.startup_id
    where d.startup_id = p_startup_id and d.kind = 'pitch_deck' and d.status = 'active' and s.status = 'published'
    order by d.created_at desc, d.id desc limit 1;
  if v_document_id is null then raise exception 'No requestable deck'; end if;
  insert into public.document_access(document_id,requester_id,status)
    values (v_document_id,(select auth.uid()),'pending')
    on conflict (document_id,requester_id) do update
      set status = 'pending', decided_by = null, expires_at = null
      where document_access.status in ('denied','revoked')
         or (document_access.status = 'approved' and document_access.expires_at <= now());
  select a.status into v_status from public.document_access a
    where a.document_id = v_document_id and a.requester_id = (select auth.uid());
  return v_status;
end $$;
revoke all on function public.request_pitch_deck_access(uuid) from public, anon, authenticated;
grant execute on function public.request_pitch_deck_access(uuid) to authenticated;

drop policy decks_read on storage.objects;
create policy decks_read on storage.objects for select to authenticated
using (bucket_id = 'pitch-decks' and exists (
  select 1 from public.documents d where d.storage_key = storage.objects.name
    and d.kind = 'pitch_deck' and d.status = 'active' and private.can_read_document(d.id)
));
create policy decks_owner_read on storage.objects for select to authenticated
using (bucket_id = 'pitch-decks' and owner_id = (select auth.uid())::text
  and (storage.foldername(storage.objects.name))[1] = (select auth.uid())::text
  and exists (select 1 from public.startups s where s.id::text = (storage.foldername(storage.objects.name))[2] and s.owner_id = (select auth.uid())));

drop policy decks_insert on storage.objects;
create policy decks_insert on storage.objects for insert to authenticated
with check (bucket_id = 'pitch-decks'
  and (storage.foldername(storage.objects.name))[1] = (select auth.uid())::text
  and lower(right(storage.objects.name,4)) = '.pdf'
  and exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.role = 'founder' and p.onboarding_status = 'complete')
  and exists (select 1 from public.startups s where s.id::text = (storage.foldername(storage.objects.name))[2] and s.owner_id = (select auth.uid()) and s.status in ('draft','published')));
create policy decks_delete on storage.objects for delete to authenticated
using (bucket_id = 'pitch-decks' and owner_id = (select auth.uid())::text
  and (storage.foldername(storage.objects.name))[1] = (select auth.uid())::text
  and exists (select 1 from public.startups s where s.id::text = (storage.foldername(storage.objects.name))[2] and s.owner_id = (select auth.uid())));
