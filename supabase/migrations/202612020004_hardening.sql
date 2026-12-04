-- Prevent mutation of authorization identity and moderation fields through broad row updates.
create function private.guard_immutable_fields() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name='profiles' and (new.user_id<>old.user_id or (new.role='admin' and old.role<>'admin' and current_user not in ('postgres','supabase_admin'))) then raise exception 'Protected profile identity'; end if;
  if tg_table_name='investor_profiles' and (new.user_id<>old.user_id or new.verified_at is distinct from old.verified_at) then raise exception 'Protected investor verification'; end if;
  if tg_table_name='mentor_profiles' and (new.user_id<>old.user_id or new.verified_at is distinct from old.verified_at) then raise exception 'Protected mentor verification'; end if;
  if tg_table_name='startups' and (new.id<>old.id or new.owner_id<>old.owner_id) then raise exception 'Protected startup identity'; end if;
  if tg_table_name='documents' and (new.id<>old.id or new.owner_id<>old.owner_id or new.storage_key<>old.storage_key or new.kind<>old.kind or new.startup_id is distinct from old.startup_id) then raise exception 'Protected document identity'; end if;
  if tg_table_name='connections' and (new.id<>old.id or new.requester_id<>old.requester_id or new.recipient_id<>old.recipient_id) then raise exception 'Protected connection participants'; end if;
  if tg_table_name='jobs' and (new.id<>old.id or new.startup_id<>old.startup_id or new.creator_id<>old.creator_id) then raise exception 'Protected job identity'; end if;
  if tg_table_name='applications' and (new.id<>old.id or new.job_id<>old.job_id or new.talent_id<>old.talent_id or new.resume_document_id is distinct from old.resume_document_id) then raise exception 'Protected application identity'; end if;
  if tg_table_name='mentor_slots' and (new.id<>old.id or new.mentor_id<>old.mentor_id) then raise exception 'Protected mentor slot identity'; end if;
  if tg_table_name='bookings' and (new.id<>old.id or new.slot_id<>old.slot_id or new.requester_id<>old.requester_id) then raise exception 'Protected booking identity'; end if;
  if tg_table_name='posts' and (new.id<>old.id or new.author_id<>old.author_id or new.status='hidden') then raise exception 'Protected post fields'; end if;
  if tg_table_name='comments' and (new.id<>old.id or new.author_id<>old.author_id or new.post_id<>old.post_id or new.status='hidden') then raise exception 'Protected comment fields'; end if;
  if tg_table_name='notifications' and (new.id<>old.id or new.recipient_id<>old.recipient_id or new.kind<>old.kind or new.entity_id is distinct from old.entity_id or new.payload<>old.payload) then raise exception 'Protected notification fields'; end if;
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['profiles','investor_profiles','mentor_profiles','startups','documents','connections','jobs','applications','mentor_slots','bookings','posts','comments','notifications'] loop
    execute format('create trigger guard_immutable before update on public.%I for each row execute function private.guard_immutable_fields()',t);
  end loop;
end $$;

-- Admin provisioning must be performed by a trusted database operator using this
-- non-API function; it is intentionally not executable by anon/authenticated.
create function private.provision_admin(p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if current_user not in ('postgres','supabase_admin') then raise exception 'Trusted database operator required'; end if;
  update public.profiles set role='admin' where user_id=p_user;
  if not found then raise exception 'Profile not found'; end if;
end $$;
revoke all on function private.provision_admin(uuid) from public, anon, authenticated;

-- Disallow client-side changes to sensitive authorization columns.
revoke update on public.profiles, public.investor_profiles, public.mentor_profiles, public.startups, public.documents, public.jobs, public.applications, public.bookings, public.notifications from authenticated;
grant update(name,bio,avatar_path,onboarding_status,role) on public.profiles to authenticated;
grant update(thesis,stages,sectors,geography,check_min,check_max) on public.investor_profiles to authenticated;
grant update(expertise,headline,hourly_rate) on public.mentor_profiles to authenticated;
grant update(name,description,industry,stage,location,status,funding_goal,currency,logo_path) on public.startups to authenticated;
grant update(status) on public.documents to authenticated;
grant update(title,description,skills,employment_type,location,compensation,status) on public.jobs to authenticated;
grant update(status) on public.applications to authenticated;
grant update(status) on public.bookings to authenticated;
grant update(read_at) on public.notifications to authenticated;
