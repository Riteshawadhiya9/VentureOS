-- The parent invariant applies to every insert, including trusted SQL sessions.
-- SECURITY DEFINER supplies a stable view of the parent row across RLS contexts;
-- caller identity and JWT claims are deliberately irrelevant to this check.
do $preflight$
begin
  if not exists (
    select 1 from pg_proc p
    where p.oid = 'private.community_lock_published_post()'::regprocedure
      and p.prosecdef
      and pg_get_userbyid(p.proowner) in ('postgres', 'supabase_admin')
      and p.proconfig @> array['search_path=""']::text[]
  ) or (
    select count(*) from pg_trigger t
    where t.tgname = 'community_lock_published_post'
      and t.tgfoid = 'private.community_lock_published_post()'::regprocedure
      and t.tgenabled <> 'D'
      and t.tgrelid in ('public.comments'::regclass, 'public.likes'::regclass)
  ) <> 2 then
    raise exception 'Phase 12 parent-lock function or trigger bindings changed';
  end if;
end $preflight$;

create or replace function private.community_lock_published_post() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.posts p
    where p.id = new.post_id and p.status = 'published'
    for share;
  if not found then
    raise exception 'Community post is unavailable' using errcode = '42501';
  end if;
  return new;
end $$;

revoke all on function private.community_lock_published_post()
  from public, anon, authenticated, service_role;
