import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/^\uFEFF/, '');
const db = await PGlite.create({ extensions: { vector, pgcrypto, btree_gist } });
try {
  await db.exec(read('scripts/phase16-local-validation/bootstrap.sql'));
  const migrations = fs.readdirSync(path.join(root, 'supabase/migrations')).filter(f => f.endsWith('.sql')).sort();
  for (const file of migrations) {
    try { await db.exec(read('supabase/migrations/' + file)); }
    catch (error) { throw Error(file + ': ' + error.message); }
  }
  console.log('Local migrations replayed:', migrations.length);
  for (const file of ['deployment_d2_profile_privacy.sql', 'deployment_d2_1_ai_quota.sql']) {
    const rows = (await db.exec(read('supabase/tests/' + file))).flatMap(r => r.rows ?? []);
    const summary = rows.find(r => 'pass_count' in r);
    console.log(file, JSON.stringify(summary), 'failures:', JSON.stringify(rows.filter(r => r.passed === false)));
    if (!summary || Number(summary.fail_count) !== 0) throw Error(file + ' failed');
  }
  if (process.argv.includes('--all')) {
    // Translate pinned hosted-test identities to fresh local synthetic identities in memory.
    // No hosted identity is created or contacted, and the checked-in tests stay unchanged.
    const p10 = read('supabase/tests/phase10_admin_regression.sql');
    const pinned = [...p10.matchAll(/\('(admin|mentor|investor|founder)',\s*'([a-f0-9-]{36})',\s*'(admin|mentor|talent)'\)/g)];
    if (pinned.length !== 4) throw Error('Unexpected pinned fixture format');
    const remap = new Map(pinned.map((m, i) => [m[2], `70000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`]));
    await db.exec(`alter table auth.users add column aud text, add column role text,
      add column encrypted_password text, add column created_at timestamptz, add column updated_at timestamptz;
      alter table auth.mfa_factors add column created_at timestamptz, add column updated_at timestamptz;
      alter table auth.sessions add column created_at timestamptz, add column updated_at timestamptz;`);
    await db.exec(read('scripts/phase16-local-validation/seed.sql'));
    for (const [, label, , role] of pinned) {
      const id = remap.get(pinned.find(m => m[1] === label)[2]);
      await db.exec(`insert into auth.users(id,email,email_confirmed_at) values('${id}','${label}@synthetic.invalid',now());
        update public.profiles set role='${role}', name='Synthetic ${label}',onboarding_status='complete' where user_id='${id}';`);
      if (role === 'mentor') await db.exec(`insert into public.mentor_profiles(user_id,headline) values('${id}','Synthetic mentor');`);
    }
    const files = fs.readdirSync(path.join(root, 'supabase/tests')).filter(f => f.endsWith('.sql')
      && !f.startsWith('deployment_d2') && !f.startsWith('phase9_concurrency_')).sort();
    for (const file of files) {
      try {
        let sql = read('supabase/tests/' + file);
        for (const [original, synthetic] of remap) sql = sql.replaceAll(original, synthetic);
        const rows = (await db.exec(sql)).flatMap(r => r.rows ?? []);
        const summary = rows.find(r => 'pass_count' in r);
        const failures = rows.filter(r => r.passed === false || r.result === 'FAIL');
        console.log(file, JSON.stringify(summary ?? { rows: rows.length }), 'failures:', failures.length);
        if (failures.length || (summary && Number(summary.fail_count))) process.exitCode = 1;
      } catch (error) {
        await db.exec('rollback');
        console.log(file, 'UNVERIFIED:', error.message);
        process.exitCode = 1;
      }
    }
  }
} catch (error) {
  console.error(error.message, error.code ?? '');
  process.exitCode = 1;
} finally { await db.close(); }
