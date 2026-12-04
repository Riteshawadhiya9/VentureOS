-- Public listing policies evaluate these helpers for guests. Both return false
-- when auth.uid() is null; no private table data is returned to the caller.
grant usage on schema private to anon;
grant execute on function private.is_admin(), private.owns_startup(uuid) to anon;
