import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const read = file => fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
const db = await PGlite.create({ extensions: { vector, pgcrypto, btree_gist } });
try {
  await db.exec(read(path.join(here, 'bootstrap.sql')));
  const dir = path.join(root, 'supabase/migrations');
  const migrations = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
  for (const file of migrations) {
    try { await db.exec(read(path.join(dir, file))); }
    catch (error) { throw new Error('Migration ' + file + ': ' + error.message); }
  }
  if (process.env.D2_AUDIT_FUNCTIONS === '1') {
    const audit = await db.query(`select n.nspname schema, p.proname name, pg_get_function_result(p.oid) result,
      has_function_privilege('anon',p.oid,'EXECUTE') anon,
      has_function_privilege('authenticated',p.oid,'EXECUTE') authenticated
      from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname in ('public','private') and p.prokind='f' and p.prosecdef
      and pg_get_functiondef(p.oid) ilike '%public.profiles%' order by 1,2`);
    console.log('Profile-dependent definer functions:', JSON.stringify(audit.rows));
  }
  const results = await db.exec(read(path.join(root, 'supabase/tests/deployment_d2_profile_privacy.sql')));
  const summary = results.flatMap(r => r.rows ?? []).find(r => 'pass_count' in r);
  const failures = results.flatMap(r => r.rows ?? []).filter(r => r.passed === false);
  console.log(JSON.stringify({ migrations: migrations.length, summary, failures }, null, 2));
  if (!summary || Number(summary.fail_count) !== 0 || Number(summary.pass_count) !== 37) process.exitCode = 1;
  for (const file of ['phase19_profile_photos.sql', 'phase20_demo_bookings.sql', 'phase20_booking_overlap.sql']) {
    const results = await db.exec(read(path.join(root, 'supabase/tests', file)));
    const checks = results.flatMap(r => r.rows ?? []).filter(r => 'passed' in r);
    if (checks.some(r => !r.passed)) throw new Error(file + ' has failed assertions');
    console.log('Local regression passed:', file, checks.length ? checks.length + ' assertions' : 'transaction assertions');
  }
  // The seed deliberately refuses this database name. Verify the guard first.
  const seed = read(path.join(root, 'supabase/seeds/d2_fictional_demo.sql'));
  let refused = false;
  try { await db.exec(seed); } catch (error) {
    if (!error.message.includes('Seed requires an empty')) throw error;
    refused = true;
    await db.exec('rollback');
  }
  if (!refused) throw new Error('Local seed guard did not reject the default database');
  // PGlite fixes the database name. Exercise the seed contents only in this
  // disposable in-memory instance with the database-name predicate simulated.
  await db.exec("set ventureos.local_demo_seed = 'on'");
  await db.exec(seed.replace("current_database() <> 'ventureos_demo_local'", 'false'));
  const counts = await db.query('select (select count(*) from public.startups) startups, (select count(*) from public.jobs) jobs, (select count(*) from public.posts) posts, (select count(*) from public.funding_opportunities) funding');
  console.log('Disposable seed content:', JSON.stringify(counts.rows));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally { await db.close(); }
