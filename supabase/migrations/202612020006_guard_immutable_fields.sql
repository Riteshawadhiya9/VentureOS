-- Phase 4B: evaluate only fields that exist on the table firing the trigger.
-- The prior combined OR expressions could evaluate NEW.verified_at for profiles,
-- preventing an authorized user from updating their own profile.
create or replace function private.guard_immutable_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'profiles' then
    if new.user_id <> old.user_id or
       (new.role = 'admin' and old.role <> 'admin' and current_user not in ('postgres', 'supabase_admin')) then
      raise exception 'Protected profile identity';
    end if;
  elsif tg_table_name = 'investor_profiles' then
    if new.user_id <> old.user_id or new.verified_at is distinct from old.verified_at then
      raise exception 'Protected investor verification';
    end if;
  elsif tg_table_name = 'mentor_profiles' then
    if new.user_id <> old.user_id or new.verified_at is distinct from old.verified_at then
      raise exception 'Protected mentor verification';
    end if;
  elsif tg_table_name = 'startups' then
    if new.id <> old.id or new.owner_id <> old.owner_id then
      raise exception 'Protected startup identity';
    end if;
  elsif tg_table_name = 'documents' then
    if new.id <> old.id or new.owner_id <> old.owner_id or new.storage_key <> old.storage_key or
       new.kind <> old.kind or new.startup_id is distinct from old.startup_id then
      raise exception 'Protected document identity';
    end if;
  elsif tg_table_name = 'connections' then
    if new.id <> old.id or new.requester_id <> old.requester_id or new.recipient_id <> old.recipient_id then
      raise exception 'Protected connection participants';
    end if;
  elsif tg_table_name = 'jobs' then
    if new.id <> old.id or new.startup_id <> old.startup_id or new.creator_id <> old.creator_id then
      raise exception 'Protected job identity';
    end if;
  elsif tg_table_name = 'applications' then
    if new.id <> old.id or new.job_id <> old.job_id or new.talent_id <> old.talent_id or
       new.resume_document_id is distinct from old.resume_document_id then
      raise exception 'Protected application identity';
    end if;
  elsif tg_table_name = 'mentor_slots' then
    if new.id <> old.id or new.mentor_id <> old.mentor_id then
      raise exception 'Protected mentor slot identity';
    end if;
  elsif tg_table_name = 'bookings' then
    if new.id <> old.id or new.slot_id <> old.slot_id or new.requester_id <> old.requester_id then
      raise exception 'Protected booking identity';
    end if;
  elsif tg_table_name = 'posts' then
    if new.id <> old.id or new.author_id <> old.author_id or new.status = 'hidden' then
      raise exception 'Protected post fields';
    end if;
  elsif tg_table_name = 'comments' then
    if new.id <> old.id or new.author_id <> old.author_id or new.post_id <> old.post_id or
       new.status = 'hidden' then
      raise exception 'Protected comment fields';
    end if;
  elsif tg_table_name = 'notifications' then
    if new.id <> old.id or new.recipient_id <> old.recipient_id or new.kind <> old.kind or
       new.entity_id is distinct from old.entity_id or new.payload <> old.payload then
      raise exception 'Protected notification fields';
    end if;
  end if;
  return new;
end $$;
