-- A suspended startup must not leave its published job cards visible.
drop policy if exists jobs_read on public.jobs;
create policy jobs_read on public.jobs
for select to anon, authenticated
using (
  (status = 'published' and exists (
    select 1 from public.startups s
    where s.id = jobs.startup_id and s.status = 'published'
  ))
  or private.owns_startup(startup_id)
  or private.is_admin()
);
