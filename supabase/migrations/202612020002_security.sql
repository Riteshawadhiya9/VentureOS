-- Deny by default. Explicit grants are required because automatic API access is disabled.
do $$ declare t text; begin
  foreach t in array array['profiles','investor_profiles','mentor_profiles','talent_profiles','startups','startup_members','documents','document_access','connections','investment_interests','jobs','applications','mentor_slots','bookings','funding_opportunities','funding_tracking','posts','comments','likes','conversations','conversation_members','messages','notifications','saved_items','reports','verification_requests','audit_logs'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
  end loop;
end $$;
grant usage on schema public to anon, authenticated;

create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$ select exists(select 1 from public.profiles where user_id = (select auth.uid()) and role = 'admin') $$;
create function private.owns_startup(p_id uuid) returns boolean language sql stable security definer set search_path = '' as $$ select exists(select 1 from public.startups where id=p_id and owner_id=(select auth.uid())) $$;
create function private.is_conversation_member(p_id uuid) returns boolean language sql stable security definer set search_path = '' as $$ select exists(select 1 from public.conversation_members where conversation_id=p_id and user_id=(select auth.uid())) $$;
create function private.can_read_document(p_id uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.documents d where d.id=p_id and (d.owner_id=(select auth.uid()) or exists(select 1 from public.document_access a where a.document_id=d.id and a.requester_id=(select auth.uid()) and a.status='approved' and (a.expires_at is null or a.expires_at>now()))))
$$;
revoke all on function private.is_admin(), private.owns_startup(uuid), private.is_conversation_member(uuid), private.can_read_document(uuid) from public;
grant usage on schema private to authenticated;
grant execute on function private.is_admin(), private.owns_startup(uuid), private.is_conversation_member(uuid), private.can_read_document(uuid) to authenticated;

grant select on public.profiles,public.investor_profiles,public.mentor_profiles,public.startups,public.jobs,public.mentor_slots,public.funding_opportunities,public.posts,public.comments,public.likes to anon;
grant select on public.profiles,public.investor_profiles,public.mentor_profiles,public.talent_profiles,public.startups,public.startup_members,public.documents,public.document_access,public.connections,public.investment_interests,public.jobs,public.applications,public.mentor_slots,public.bookings,public.funding_opportunities,public.funding_tracking,public.posts,public.comments,public.likes,public.conversations,public.conversation_members,public.messages,public.notifications,public.saved_items,public.reports,public.verification_requests to authenticated;
grant insert,update on public.profiles,public.investor_profiles,public.mentor_profiles,public.talent_profiles,public.startups,public.documents,public.document_access,public.connections,public.investment_interests,public.jobs,public.applications,public.mentor_slots,public.bookings,public.funding_opportunities,public.funding_tracking,public.posts,public.comments,public.notifications,public.reports,public.verification_requests to authenticated;
grant insert on public.startup_members,public.likes,public.conversations,public.conversation_members,public.messages,public.saved_items to authenticated;
grant delete on public.likes,public.saved_items to authenticated;

create policy profiles_public on public.profiles for select to anon,authenticated using (true);
create policy profiles_self_update on public.profiles for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()) and role <> 'admin');
create policy investor_public on public.investor_profiles for select to anon,authenticated using (true);
create policy investor_owner_write on public.investor_profiles for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()) and verified_at is null and exists(select 1 from public.profiles where user_id=(select auth.uid()) and role='investor'));
create policy mentor_public on public.mentor_profiles for select to anon,authenticated using (true);
create policy mentor_owner_write on public.mentor_profiles for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()) and verified_at is null and exists(select 1 from public.profiles where user_id=(select auth.uid()) and role='mentor'));
create policy talent_self on public.talent_profiles for select to authenticated using (user_id=(select auth.uid()));
create policy talent_write on public.talent_profiles for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()) and exists(select 1 from public.profiles where user_id=(select auth.uid()) and role='talent'));

create policy startup_read on public.startups for select to anon,authenticated using (status='published' or owner_id=(select auth.uid()) or private.is_admin());
create policy startup_insert on public.startups for insert to authenticated with check (owner_id=(select auth.uid()) and status='draft' and exists(select 1 from public.profiles where user_id=(select auth.uid()) and role='founder'));
create policy startup_update on public.startups for update to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()) and status in ('draft','pending','archived'));
create policy members_read on public.startup_members for select to authenticated using (user_id=(select auth.uid()) or private.owns_startup(startup_id));
create policy members_owner_insert on public.startup_members for insert to authenticated with check (private.owns_startup(startup_id));

create policy documents_read on public.documents for select to authenticated using (private.can_read_document(id));
create policy documents_insert on public.documents for insert to authenticated with check (owner_id=(select auth.uid()) and ((kind='resume' and startup_id is null) or (kind='pitch_deck' and startup_id is not null and private.owns_startup(startup_id))) and storage_key like owner_id::text || '/%');
create policy documents_update on public.documents for update to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create policy access_read on public.document_access for select to authenticated using (requester_id=(select auth.uid()) or exists(select 1 from public.documents d where d.id=document_id and d.owner_id=(select auth.uid())));
create policy access_request on public.document_access for insert to authenticated with check (requester_id=(select auth.uid()) and status='pending' and decided_by is null and expires_at is null and exists(select 1 from public.documents d where d.id=document_id and d.kind='pitch_deck' and d.owner_id <> (select auth.uid())));
create policy access_owner_decide on public.document_access for update to authenticated using (exists(select 1 from public.documents d where d.id=document_id and d.owner_id=(select auth.uid()))) with check (decided_by=(select auth.uid()) and status in ('approved','denied','revoked'));

create policy connections_read on public.connections for select to authenticated using (requester_id=(select auth.uid()) or recipient_id=(select auth.uid()));
create policy connections_insert on public.connections for insert to authenticated with check (requester_id=(select auth.uid()) and status='pending');
create policy connections_update on public.connections for update to authenticated using (requester_id=(select auth.uid()) or recipient_id=(select auth.uid())) with check ((recipient_id=(select auth.uid()) and status in ('accepted','declined','blocked')) or (requester_id=(select auth.uid()) and status='cancelled'));
create policy interests_self on public.investment_interests for all to authenticated using (investor_id=(select auth.uid())) with check (investor_id=(select auth.uid()) and exists(select 1 from public.profiles where user_id=(select auth.uid()) and role='investor'));

create policy jobs_read on public.jobs for select to anon,authenticated using (status='published' or private.owns_startup(startup_id));
create policy jobs_insert on public.jobs for insert to authenticated with check (creator_id=(select auth.uid()) and private.owns_startup(startup_id) and status='draft');
create policy jobs_update on public.jobs for update to authenticated using (private.owns_startup(startup_id)) with check (private.owns_startup(startup_id));
create policy applications_read on public.applications for select to authenticated using (talent_id=(select auth.uid()) or exists(select 1 from public.jobs j where j.id=job_id and private.owns_startup(j.startup_id)));
create policy applications_insert on public.applications for insert to authenticated with check (talent_id=(select auth.uid()) and status='submitted' and exists(select 1 from public.profiles where user_id=(select auth.uid()) and role='talent') and exists(select 1 from public.jobs where id=job_id and status='published') and (resume_document_id is null or exists(select 1 from public.documents where id=resume_document_id and owner_id=(select auth.uid()) and kind='resume')));
create policy applications_update on public.applications for update to authenticated using (talent_id=(select auth.uid())) with check (talent_id=(select auth.uid()) and status='withdrawn');

create policy slots_read on public.mentor_slots for select to anon,authenticated using (status='available' or mentor_id=(select auth.uid()));
create policy slots_insert on public.mentor_slots for insert to authenticated with check (mentor_id=(select auth.uid()) and exists(select 1 from public.profiles where user_id=(select auth.uid()) and role='mentor'));
create policy slots_update on public.mentor_slots for update to authenticated using (mentor_id=(select auth.uid())) with check (mentor_id=(select auth.uid()));
create policy bookings_read on public.bookings for select to authenticated using (requester_id=(select auth.uid()) or exists(select 1 from public.mentor_slots s where s.id=slot_id and s.mentor_id=(select auth.uid())));
create policy bookings_insert on public.bookings for insert to authenticated with check (requester_id=(select auth.uid()) and status='requested' and exists(select 1 from public.mentor_slots s where s.id=slot_id and s.status='available' and s.mentor_id <> (select auth.uid()) and s.starts_at>now()));
create policy bookings_update on public.bookings for update to authenticated using (requester_id=(select auth.uid()) or exists(select 1 from public.mentor_slots s where s.id=slot_id and s.mentor_id=(select auth.uid()))) with check (status in ('accepted','declined','cancelled','completed'));

create policy funding_public on public.funding_opportunities for select to anon,authenticated using (status='published' or private.is_admin());
create policy funding_admin_insert on public.funding_opportunities for insert to authenticated with check (private.is_admin());
create policy funding_admin_update on public.funding_opportunities for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy tracking_self on public.funding_tracking for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy posts_public on public.posts for select to anon,authenticated using (status='published' or author_id=(select auth.uid()) or private.is_admin());
create policy posts_insert on public.posts for insert to authenticated with check (author_id=(select auth.uid()) and status='published');
create policy posts_update on public.posts for update to authenticated using (author_id=(select auth.uid())) with check (author_id=(select auth.uid()) and status in ('published','removed'));
create policy comments_public on public.comments for select to anon,authenticated using (status='published' or author_id=(select auth.uid()) or private.is_admin());
create policy comments_insert on public.comments for insert to authenticated with check (author_id=(select auth.uid()) and status='published' and exists(select 1 from public.posts where id=post_id and status='published'));
create policy comments_update on public.comments for update to authenticated using (author_id=(select auth.uid())) with check (author_id=(select auth.uid()) and status in ('published','removed'));
create policy likes_public on public.likes for select to anon,authenticated using (true);
create policy likes_self_insert on public.likes for insert to authenticated with check (user_id=(select auth.uid()));
create policy likes_self_delete on public.likes for delete to authenticated using (user_id=(select auth.uid()));

create policy conversations_read on public.conversations for select to authenticated using (private.is_conversation_member(id));
create policy conversation_members_read on public.conversation_members for select to authenticated using (private.is_conversation_member(conversation_id));
create policy messages_read on public.messages for select to authenticated using (private.is_conversation_member(conversation_id));
create policy messages_send on public.messages for insert to authenticated with check (sender_id=(select auth.uid()) and private.is_conversation_member(conversation_id) and exists(select 1 from public.conversations c join public.connections x on x.id=c.connection_id where c.id=conversation_id and x.status='accepted'));
-- Conversation creation and membership require a trusted transactional server operation in a later phase.
create policy notifications_self on public.notifications for select to authenticated using (recipient_id=(select auth.uid()));
create policy notifications_read_update on public.notifications for update to authenticated using (recipient_id=(select auth.uid())) with check (recipient_id=(select auth.uid()) and read_at is not null);
create policy saves_self on public.saved_items for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy reports_self_or_admin on public.reports for select to authenticated using (reporter_id=(select auth.uid()) or private.is_admin());
create policy reports_insert on public.reports for insert to authenticated with check (reporter_id=(select auth.uid()) and status='open' and moderator_id is null);
create policy reports_admin_update on public.reports for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy verification_self_or_admin on public.verification_requests for select to authenticated using (requester_id=(select auth.uid()) or private.is_admin());
create policy verification_insert on public.verification_requests for insert to authenticated with check (requester_id=(select auth.uid()) and status='pending' and decided_by is null);
create policy verification_admin_update on public.verification_requests for update to authenticated using (private.is_admin()) with check (private.is_admin());
-- audit_logs deliberately has no client grants or policies; trusted backend writes only.
