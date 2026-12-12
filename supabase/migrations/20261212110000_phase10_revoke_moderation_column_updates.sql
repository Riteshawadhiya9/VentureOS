-- Phase 10: moderation writes must pass through the audited admin RPC.
-- Revoke only direct API-role and PUBLIC grants. Do not modify shared roles.

do $migration$
declare
  v_table text;
  v_role name;
  v_column name;
  v_key text;
  v_trusted_before jsonb := '{}'::jsonb;
  v_trusted_after jsonb := '{}'::jsonb;
begin
  -- Snapshot effective trusted-role UPDATE privileges, including column-level
  -- rights, so this migration can prove those rights remain unchanged.
  for v_role in
    select r.rolname
    from pg_roles r
    where r.rolname in ('postgres', 'supabase_admin', 'service_role')
    order by r.rolname
  loop
    foreach v_table in array array['reports', 'verification_requests'] loop
      v_key := format('%s:%s:table', v_role, v_table);
      v_trusted_before := v_trusted_before || jsonb_build_object(
        v_key,
        has_table_privilege(v_role, format('public.%I', v_table), 'UPDATE')
      );

      for v_column in
        select a.attname
        from pg_attribute a
        where a.attrelid = format('public.%I', v_table)::regclass
          and a.attnum > 0
          and not a.attisdropped
      loop
        v_key := format('%s:%s:%s', v_role, v_table, v_column);
        v_trusted_before := v_trusted_before || jsonb_build_object(
          v_key,
          has_column_privilege(v_role, format('public.%I', v_table), v_column, 'UPDATE')
        );
      end loop;
    end loop;
  end loop;

  foreach v_table in array array['reports', 'verification_requests'] loop
    execute format(
      'revoke update on table public.%I from public, anon, authenticated',
      v_table
    );

    -- Table-level REVOKE does not remove separately granted column rights.
    for v_column in
      select a.attname
      from pg_attribute a
      where a.attrelid = format('public.%I', v_table)::regclass
        and a.attnum > 0
        and not a.attisdropped
    loop
      execute format(
        'revoke update (%I) on table public.%I from public, anon, authenticated',
        v_column, v_table
      );
    end loop;
  end loop;

  -- Any API UPDATE that remains now comes from inherited or otherwise indirect
  -- privileges. Stop with a useful diagnostic; never revoke from shared roles.
  for v_role in select unnest(array['anon', 'authenticated']::name[]) loop
    foreach v_table in array array['reports', 'verification_requests'] loop
      if has_table_privilege(v_role, format('public.%I', v_table), 'UPDATE') then
        raise exception
          'Inherited UPDATE remains for API role % on public.%; refusing to modify shared roles',
          v_role, v_table;
      end if;

      for v_column in
        select a.attname
        from pg_attribute a
        where a.attrelid = format('public.%I', v_table)::regclass
          and a.attnum > 0
          and not a.attisdropped
      loop
        if has_column_privilege(v_role, format('public.%I', v_table), v_column, 'UPDATE') then
          raise exception
            'Inherited column UPDATE remains for API role % on public.%.%; refusing to modify shared roles',
            v_role, v_table, v_column;
        end if;
      end loop;
    end loop;
  end loop;

  -- Final effective-privilege checks remain explicit after the inherited-grant
  -- diagnostics above.
  if exists (
    select 1
    from unnest(array['anon', 'authenticated']::name[]) as api_roles(role_name)
    cross join unnest(array['reports', 'verification_requests']::text[]) as target_tables(table_name)
    where has_table_privilege(api_roles.role_name, format('public.%I', target_tables.table_name), 'UPDATE')
       or exists (
         select 1
         from pg_attribute a
         where a.attrelid = format('public.%I', target_tables.table_name)::regclass
           and a.attnum > 0
           and not a.attisdropped
           and has_column_privilege(api_roles.role_name, format('public.%I', target_tables.table_name), a.attname, 'UPDATE')
       )
  ) then
    raise exception 'Final effective API UPDATE privilege check failed for moderation tables';
  end if;

  -- Verify that postgres, supabase_admin, and service_role retain exactly the
  -- same effective table and column UPDATE privileges captured before revokes.
  for v_role in
    select r.rolname
    from pg_roles r
    where r.rolname in ('postgres', 'supabase_admin', 'service_role')
    order by r.rolname
  loop
    foreach v_table in array array['reports', 'verification_requests'] loop
      v_key := format('%s:%s:table', v_role, v_table);
      v_trusted_after := v_trusted_after || jsonb_build_object(
        v_key,
        has_table_privilege(v_role, format('public.%I', v_table), 'UPDATE')
      );

      for v_column in
        select a.attname
        from pg_attribute a
        where a.attrelid = format('public.%I', v_table)::regclass
          and a.attnum > 0
          and not a.attisdropped
      loop
        v_key := format('%s:%s:%s', v_role, v_table, v_column);
        v_trusted_after := v_trusted_after || jsonb_build_object(
          v_key,
          has_column_privilege(v_role, format('public.%I', v_table), v_column, 'UPDATE')
        );
      end loop;
    end loop;
  end loop;

  if v_trusted_after is distinct from v_trusted_before then
    raise exception 'Trusted operator or service_role effective UPDATE privileges changed';
  end if;
end
$migration$;
