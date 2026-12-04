-- Phase 4A: additive schema. No seed records are inserted into hosted projects.
create extension if not exists pgcrypto;
create extension if not exists btree_gist;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create function private.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'talent' check (role in ('founder','investor','mentor','talent','admin')),
  name text not null default '' check (length(name) <= 160), bio text,
  avatar_path text, onboarding_status text not null default 'pending' check (onboarding_status in ('pending','complete')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create function private.create_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles(user_id) values (new.id); return new; end $$;
create trigger auth_user_profile after insert on auth.users for each row execute function private.create_profile();
create function private.guard_profile_role() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.role = 'admin' and old.role is distinct from 'admin' and current_user not in ('postgres','supabase_admin') then
    raise exception 'Admin role requires trusted provisioning';
  end if;
  if old.role = 'admin' and new.role is distinct from old.role then raise exception 'Admin role cannot be self changed'; end if;
  return new;
end $$;
create trigger profile_role_guard before update on public.profiles for each row execute function private.guard_profile_role();

create table public.investor_profiles (user_id uuid primary key references public.profiles(user_id) on delete cascade, thesis text, stages text[] not null default '{}', sectors text[] not null default '{}', geography text[] not null default '{}', check_min numeric(16,2), check_max numeric(16,2), verified_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), check (check_min is null or check_min >= 0), check (check_max is null or check_max >= coalesce(check_min,0)));
create table public.mentor_profiles (user_id uuid primary key references public.profiles(user_id) on delete cascade, expertise text[] not null default '{}', headline text, hourly_rate numeric(12,2) check (hourly_rate is null or hourly_rate >= 0), verified_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.talent_profiles (user_id uuid primary key references public.profiles(user_id) on delete cascade, skills text[] not null default '{}', experience_years int check (experience_years between 0 and 80), location text, preferences jsonb not null default '{}', created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table public.startups (id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(user_id), slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'), name text not null check (length(name) between 1 and 160), description text, industry text, stage text, location text, status text not null default 'draft' check (status in ('draft','pending','published','suspended','archived')), funding_goal numeric(16,2) check (funding_goal is null or funding_goal >= 0), currency char(3) not null default 'USD', logo_path text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index startups_discovery on public.startups(status, industry, stage, created_at desc);
create index startups_owner on public.startups(owner_id);
create table public.startup_members (startup_id uuid not null references public.startups(id) on delete cascade, user_id uuid not null references public.profiles(user_id) on delete cascade, member_role text not null default 'member' check (member_role in ('member','manager')), created_at timestamptz not null default now(), primary key(startup_id,user_id));
create index startup_members_user on public.startup_members(user_id);

create table public.documents (id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(user_id), startup_id uuid references public.startups(id), kind text not null check (kind in ('pitch_deck','resume')), storage_key text not null unique, mime_type text not null, size_bytes bigint not null check (size_bytes between 1 and 20971520), status text not null default 'active' check (status in ('active','revoked')), created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index documents_owner on public.documents(owner_id);
create table public.document_access (document_id uuid not null references public.documents(id) on delete cascade, requester_id uuid not null references public.profiles(user_id) on delete cascade, status text not null default 'pending' check (status in ('pending','approved','denied','revoked')), decided_by uuid references public.profiles(user_id), expires_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), primary key(document_id,requester_id));
create index document_access_requester on public.document_access(requester_id);

create table public.connections (id uuid primary key default gen_random_uuid(), requester_id uuid not null references public.profiles(user_id), recipient_id uuid not null references public.profiles(user_id), status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled','blocked')), pair_low uuid generated always as (least(requester_id,recipient_id)) stored, pair_high uuid generated always as (greatest(requester_id,recipient_id)) stored, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), check (requester_id <> recipient_id), unique(pair_low,pair_high));
create index connections_recipient on public.connections(recipient_id,status);
create table public.investment_interests (investor_id uuid not null references public.profiles(user_id), startup_id uuid not null references public.startups(id) on delete cascade, status text not null default 'interested' check (status in ('interested','withdrawn')), created_at timestamptz not null default now(), primary key(investor_id,startup_id));

create table public.jobs (id uuid primary key default gen_random_uuid(), startup_id uuid not null references public.startups(id) on delete cascade, creator_id uuid not null references public.profiles(user_id), title text not null, description text not null, skills text[] not null default '{}', employment_type text, location text, compensation jsonb, status text not null default 'draft' check (status in ('draft','published','closed')), created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index jobs_discovery on public.jobs(status,created_at desc);
create index jobs_startup on public.jobs(startup_id);
create table public.applications (id uuid primary key default gen_random_uuid(), job_id uuid not null references public.jobs(id) on delete cascade, talent_id uuid not null references public.profiles(user_id), resume_document_id uuid references public.documents(id), cover_note text, status text not null default 'submitted' check (status in ('submitted','reviewing','shortlisted','rejected','withdrawn')), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(job_id,talent_id));
create index applications_talent on public.applications(talent_id,created_at desc);

create table public.mentor_slots (id uuid primary key default gen_random_uuid(), mentor_id uuid not null references public.profiles(user_id), starts_at timestamptz not null, ends_at timestamptz not null, status text not null default 'available' check (status in ('available','unavailable')), created_at timestamptz not null default now(), check (ends_at > starts_at), exclude using gist (mentor_id with =, tstzrange(starts_at,ends_at,'[)') with &&) where (status = 'available'));
create index mentor_slots_mentor_time on public.mentor_slots(mentor_id,starts_at);
create table public.bookings (id uuid primary key default gen_random_uuid(), slot_id uuid not null references public.mentor_slots(id), requester_id uuid not null references public.profiles(user_id), status text not null default 'requested' check (status in ('requested','accepted','declined','cancelled','completed')), meeting_note text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create unique index bookings_one_active_slot on public.bookings(slot_id) where status in ('requested','accepted');
create index bookings_requester on public.bookings(requester_id,created_at desc);

create table public.funding_opportunities (id uuid primary key default gen_random_uuid(), title text not null, source_url text not null check (source_url ~ '^https://'), eligibility text, deadline timestamptz, status text not null default 'draft' check (status in ('draft','published','archived')), source_version text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index funding_status_deadline on public.funding_opportunities(status,deadline);
create table public.funding_tracking (user_id uuid not null references public.profiles(user_id) on delete cascade, opportunity_id uuid not null references public.funding_opportunities(id) on delete cascade, status text not null default 'saved' check (status in ('saved','planning','applied','closed')), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), primary key(user_id,opportunity_id));
create table public.posts (id uuid primary key default gen_random_uuid(), author_id uuid not null references public.profiles(user_id), body text not null check (length(body) between 1 and 10000), status text not null default 'published' check (status in ('published','hidden','removed')), created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index posts_feed on public.posts(status,created_at desc);
create table public.comments (id uuid primary key default gen_random_uuid(), post_id uuid not null references public.posts(id) on delete cascade, author_id uuid not null references public.profiles(user_id), body text not null check (length(body) between 1 and 5000), status text not null default 'published' check (status in ('published','hidden','removed')), created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index comments_post_time on public.comments(post_id,created_at);
create table public.likes (post_id uuid not null references public.posts(id) on delete cascade, user_id uuid not null references public.profiles(user_id), created_at timestamptz not null default now(), primary key(post_id,user_id));
create index likes_user on public.likes(user_id);

create table public.conversations (id uuid primary key default gen_random_uuid(), connection_id uuid not null unique references public.connections(id), created_at timestamptz not null default now());
create table public.conversation_members (conversation_id uuid not null references public.conversations(id) on delete cascade, user_id uuid not null references public.profiles(user_id), created_at timestamptz not null default now(), primary key(conversation_id,user_id));
create index conversation_members_user on public.conversation_members(user_id);
create table public.messages (id uuid primary key default gen_random_uuid(), conversation_id uuid not null references public.conversations(id) on delete cascade, sender_id uuid not null references public.profiles(user_id), body text not null check (length(body) between 1 and 10000), client_key uuid, created_at timestamptz not null default now(), unique(conversation_id,sender_id,client_key));
create index messages_conversation_time on public.messages(conversation_id,created_at desc);
create table public.notifications (id uuid primary key default gen_random_uuid(), recipient_id uuid not null references public.profiles(user_id), kind text not null, entity_id uuid, payload jsonb not null default '{}', read_at timestamptz, created_at timestamptz not null default now());
create index notifications_recipient_time on public.notifications(recipient_id,created_at desc);
create table public.saved_items (user_id uuid not null references public.profiles(user_id) on delete cascade, entity_type text not null check (entity_type in ('startup','job','mentor','funding')), entity_id uuid not null, created_at timestamptz not null default now(), primary key(user_id,entity_type,entity_id));

create table public.reports (id uuid primary key default gen_random_uuid(), reporter_id uuid not null references public.profiles(user_id), target_type text not null, target_id uuid not null, reason text not null, status text not null default 'open' check (status in ('open','resolved','dismissed')), moderator_id uuid references public.profiles(user_id), resolution text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index reports_status on public.reports(status,created_at);
create table public.verification_requests (id uuid primary key default gen_random_uuid(), requester_id uuid not null references public.profiles(user_id), target_type text not null, target_id uuid not null, evidence_path text, status text not null default 'pending' check (status in ('pending','approved','rejected')), decided_by uuid references public.profiles(user_id), decision_reason text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index verification_status on public.verification_requests(status,created_at);
create table public.audit_logs (id uuid primary key default gen_random_uuid(), actor_id uuid references public.profiles(user_id), action text not null, target_type text not null, target_id uuid, metadata jsonb not null default '{}', created_at timestamptz not null default now());

do $$ declare t text; begin
  foreach t in array array['profiles','investor_profiles','mentor_profiles','talent_profiles','startups','documents','document_access','connections','jobs','applications','bookings','funding_opportunities','funding_tracking','posts','comments','reports','verification_requests'] loop
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function private.touch_updated_at()',t);
  end loop;
end $$;
