-- Phase 12: authenticated community, terminal owner removal, and safe reports.
-- Preserve the Phase 10 admin_resolve_case RPC and immutable-field guards.

do $grants$
declare t text; c text; r text; p text; before_rights jsonb := '{}'::jsonb; after_rights jsonb := '{}'::jsonb;
begin
  foreach r in array array['postgres','supabase_admin','service_role'] loop
    foreach t in array array['posts','comments','likes','reports'] loop
      foreach p in array array['SELECT','INSERT','UPDATE','DELETE'] loop
        before_rights := before_rights || jsonb_build_object(r||'.'||t||'.table.'||p,
          has_table_privilege(r,format('public.%I',t),p));
      end loop;
      for c in select a.attname from pg_attribute a
        where a.attrelid = format('public.%I', t)::regclass and a.attnum > 0 and not a.attisdropped loop
        foreach p in array array['SELECT','INSERT','UPDATE'] loop
          before_rights := before_rights || jsonb_build_object(r||'.'||t||'.'||c||'.'||p,
            has_column_privilege(r,format('public.%I',t),c,p));
        end loop;
      end loop;
    end loop;
  end loop;
  foreach t in array array['posts','comments','likes','reports'] loop
    execute format('revoke insert, update on public.%I from public, anon, authenticated', t);
    for c in select a.attname from pg_attribute a
      where a.attrelid = format('public.%I', t)::regclass and a.attnum > 0 and not a.attisdropped loop
      execute format('revoke insert (%I), update (%I) on public.%I from public, anon, authenticated', c, c, t);
    end loop;
  end loop;
  foreach t in array array['posts','comments','reports'] loop
    execute format('revoke delete on public.%I from public, anon, authenticated', t);
  end loop;
  foreach t in array array['posts','comments','likes'] loop
    execute format('revoke select on public.%I from public, anon', t);
    for c in select a.attname from pg_attribute a
      where a.attrelid = format('public.%I', t)::regclass and a.attnum > 0 and not a.attisdropped loop
      execute format('revoke select (%I) on public.%I from public, anon', c, t);
    end loop;
  end loop;
  execute 'grant insert (author_id, body), update (body, status) on public.posts to authenticated';
  execute 'grant insert (post_id, author_id, body), update (body, status) on public.comments to authenticated';
  execute 'grant insert (post_id, user_id) on public.likes to authenticated';
  execute 'grant insert (reporter_id, target_type, target_id, reason) on public.reports to authenticated';
  foreach r in array array['postgres','supabase_admin','service_role'] loop
    foreach t in array array['posts','comments','likes','reports'] loop
      foreach p in array array['SELECT','INSERT','UPDATE','DELETE'] loop
        after_rights := after_rights || jsonb_build_object(r||'.'||t||'.table.'||p,
          has_table_privilege(r,format('public.%I',t),p));
      end loop;
      for c in select a.attname from pg_attribute a
        where a.attrelid = format('public.%I', t)::regclass and a.attnum > 0 and not a.attisdropped loop
        foreach p in array array['SELECT','INSERT','UPDATE'] loop
          after_rights := after_rights || jsonb_build_object(r||'.'||t||'.'||c||'.'||p,
            has_column_privilege(r,format('public.%I',t),c,p));
        end loop;
      end loop;
    end loop;
  end loop;
  if after_rights is distinct from before_rights then
    raise exception 'Trusted operator community privileges changed';
  end if;
end $grants$;

drop policy posts_public on public.posts;
create policy posts_member_read on public.posts for select to authenticated using (
  status = 'published' or author_id = (select auth.uid()) or private.is_admin()
);
drop policy posts_insert on public.posts;
create policy posts_insert on public.posts for insert to authenticated with check (
  author_id = (select auth.uid()) and status = 'published'
  and length(btrim(body)) between 1 and 10000
  and exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.onboarding_status = 'complete')
);
drop policy posts_update on public.posts;
create policy posts_update on public.posts for update to authenticated
  using (author_id = (select auth.uid()) and status = 'published')
  with check (author_id = (select auth.uid()) and status in ('published','removed')
    and length(btrim(body)) between 1 and 10000);

drop policy comments_public on public.comments;
create policy comments_member_read on public.comments for select to authenticated using (
  author_id = (select auth.uid()) or private.is_admin() or
  (status = 'published' and exists (
    select 1 from public.posts p where p.id = post_id and p.status = 'published'))
);
drop policy comments_insert on public.comments;
create policy comments_insert on public.comments for insert to authenticated with check (
  author_id = (select auth.uid()) and status = 'published'
  and length(btrim(body)) between 1 and 5000
  and exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.onboarding_status = 'complete')
  and exists (select 1 from public.posts p where p.id = post_id and p.status = 'published')
);
drop policy comments_update on public.comments;
create policy comments_update on public.comments for update to authenticated
  using (author_id = (select auth.uid()) and status = 'published'
    and exists (select 1 from public.posts p where p.id = post_id and p.status = 'published'))
  with check (author_id = (select auth.uid()) and status in ('published','removed')
    and length(btrim(body)) between 1 and 5000
    and exists (select 1 from public.posts p where p.id = post_id and p.status = 'published'));

-- A separate invoker trigger compares OLD and NEW, which RLS cannot do.
-- The existing Phase 10 guard continues to protect identity and Admin removal.
create function private.community_guard_transition() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' then
    if old.author_id is distinct from auth.uid() or old.status <> 'published'
       or new.status not in ('published','removed')
       or (new.status = 'removed' and new.body is distinct from old.body) then
      raise exception 'Community content transition denied' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
revoke all on function private.community_guard_transition() from public, anon, authenticated, service_role;
create trigger community_guard_transition before update on public.posts
  for each row execute function private.community_guard_transition();
create trigger community_guard_transition before update on public.comments
  for each row execute function private.community_guard_transition();

-- A plain RLS EXISTS check can race a concurrent parent removal. Hold a
-- conflicting row lock until the child INSERT commits, then check status.
create function private.community_lock_published_post() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('request.jwt.claim.role', true) = 'authenticated' then
    perform 1 from public.posts p where p.id = new.post_id and p.status = 'published' for share;
    if not found then
      raise exception 'Community post is unavailable' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
revoke all on function private.community_lock_published_post() from public, anon, authenticated, service_role;
create trigger community_lock_published_post before insert on public.comments
  for each row execute function private.community_lock_published_post();
create trigger community_lock_published_post before insert on public.likes
  for each row execute function private.community_lock_published_post();

drop policy likes_public on public.likes;
create policy likes_member_read on public.likes for select to authenticated using (
  exists (select 1 from public.posts p where p.id = post_id and p.status = 'published')
);
drop policy likes_self_insert on public.likes;
create policy likes_self_insert on public.likes for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.onboarding_status = 'complete')
  and exists (select 1 from public.posts p where p.id = post_id and p.status = 'published')
);
-- The existing unique primary key and owner-only DELETE policy remain intact.

drop policy reports_insert on public.reports;
create policy reports_insert on public.reports for insert to authenticated with check (
  reporter_id = (select auth.uid()) and status = 'open'
  and moderator_id is null and resolution is null
  and length(btrim(reason)) between 3 and 1200
  and exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.onboarding_status = 'complete')
  and (
    (target_type = 'post' and exists (
      select 1 from public.posts p where p.id = target_id and p.status = 'published'))
    or (target_type = 'comment' and exists (
      select 1 from public.comments c join public.posts p on p.id = c.post_id
      where c.id = target_id and c.status = 'published' and p.status = 'published'))
    or (target_type = 'startup' and exists (
      select 1 from public.startups s where s.id = target_id and s.status = 'published'))
    or (target_type = 'job' and exists (
      select 1 from public.jobs j where j.id = target_id and j.status = 'published'))
  )
);

do $checks$
declare t text; c text;
begin
  foreach t in array array['posts','comments','likes','reports'] loop
    if has_table_privilege('anon',format('public.%I',t),'INSERT')
       or has_table_privilege('anon',format('public.%I',t),'UPDATE') then
      raise exception 'Anonymous inherited write privilege remains on %; inspect shared roles', t;
    end if;
    for c in select a.attname from pg_attribute a
      where a.attrelid = format('public.%I', t)::regclass and a.attnum > 0 and not a.attisdropped loop
      if has_column_privilege('anon',format('public.%I',t),c,'INSERT')
         or has_column_privilege('anon',format('public.%I',t),c,'UPDATE') then
        raise exception 'Anonymous inherited write privilege remains on %.%; inspect shared roles', t,c;
      end if;
    end loop;
  end loop;
  foreach t in array array['posts','comments','likes'] loop
    if has_table_privilege('anon',format('public.%I',t),'SELECT') then
      raise exception 'Anonymous inherited SELECT remains on %; inspect shared roles', t;
    end if;
    for c in select a.attname from pg_attribute a
      where a.attrelid = format('public.%I', t)::regclass and a.attnum > 0 and not a.attisdropped loop
      if has_column_privilege('anon',format('public.%I',t),c,'SELECT') then
        raise exception 'Anonymous inherited SELECT remains on %.%; inspect shared roles', t,c;
      end if;
    end loop;
  end loop;
  foreach t in array array['posts','comments'] loop
    if has_column_privilege('authenticated',format('public.%I',t),'author_id','UPDATE')
       or has_column_privilege('authenticated',format('public.%I',t),'created_at','UPDATE')
       or not has_column_privilege('authenticated',format('public.%I',t),'body','UPDATE') then
      raise exception 'Community UPDATE privileges are unexpected on %', t;
    end if;
  end loop;
  foreach t in array array['likes','reports'] loop
    if has_table_privilege('authenticated',format('public.%I',t),'UPDATE') then
      raise exception 'Authenticated inherited UPDATE remains on %; inspect shared roles', t;
    end if;
    for c in select a.attname from pg_attribute a
      where a.attrelid = format('public.%I', t)::regclass and a.attnum > 0 and not a.attisdropped loop
      if has_column_privilege('authenticated',format('public.%I',t),c,'UPDATE') then
        raise exception 'Authenticated inherited UPDATE remains on %.%; inspect shared roles', t,c;
      end if;
    end loop;
  end loop;
  foreach t in array array['posts','comments','reports'] loop
    if has_table_privilege('anon',format('public.%I',t),'DELETE')
       or has_table_privilege('authenticated',format('public.%I',t),'DELETE') then
      raise exception 'Physical community DELETE privilege remains on %; inspect shared roles', t;
    end if;
  end loop;
  if has_table_privilege('anon','public.likes','DELETE')
     or not has_table_privilege('authenticated','public.likes','DELETE') then
    raise exception 'Unlike DELETE privileges are unexpected';
  end if;
  foreach t in array array['posts','comments','likes','reports'] loop
    for c in select a.attname from pg_attribute a
      where a.attrelid = format('public.%I', t)::regclass and a.attnum > 0 and not a.attisdropped loop
      if c <> all(case t
            when 'posts' then array['author_id','body']
            when 'comments' then array['post_id','author_id','body']
            when 'likes' then array['post_id','user_id']
            else array['reporter_id','target_type','target_id','reason'] end)
         and has_column_privilege('authenticated',format('public.%I',t),c,'INSERT') then
        raise exception 'Prohibited authenticated INSERT privilege remains on %.%', t,c;
      end if;
      if (t in ('likes','reports') or c <> all(array['body','status']))
         and has_column_privilege('authenticated',format('public.%I',t),c,'UPDATE') then
        raise exception 'Prohibited authenticated UPDATE privilege remains on %.%', t,c;
      end if;
    end loop;
  end loop;
  if has_column_privilege('authenticated','public.reports','status','INSERT')
     or has_column_privilege('authenticated','public.reports','id','INSERT')
     or has_column_privilege('authenticated','public.reports','moderator_id','INSERT')
     or has_column_privilege('authenticated','public.reports','resolution','INSERT')
     or has_table_privilege('authenticated','public.reports','UPDATE')
     or has_column_privilege('authenticated','public.posts','id','INSERT')
     or has_column_privilege('authenticated','public.comments','id','INSERT')
     or has_column_privilege('authenticated','public.likes','created_at','INSERT')
     or not has_table_privilege('service_role','public.posts','UPDATE')
     or not has_table_privilege('service_role','public.reports','UPDATE')
     or not has_table_privilege('postgres','public.posts','UPDATE') then
    raise exception 'Community report or trusted operator privileges are unexpected';
  end if;
end $checks$;
