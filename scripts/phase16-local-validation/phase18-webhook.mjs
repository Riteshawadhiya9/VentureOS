import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const read = p => fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'');
const db = await PGlite.create({ extensions: { vector, pgcrypto, btree_gist } });
try {
  await db.exec(read(path.join(here,'bootstrap.sql')));
  const dir = path.join(root,'supabase/migrations');
  const files = fs.readdirSync(dir).filter(f=>f.endsWith('.sql')).sort();
  for (const f of files) await db.exec(read(path.join(dir,f)));
  await db.exec(read(path.join(root,'supabase/tests/phase18_razorpay_regression.sql')));
  console.log('Phase 18 payment regression passed');
  const results = await db.exec(read(path.join(root,'supabase/tests/phase18_webhook_regression.sql')));
  const rows = results.flatMap(r=>r.rows??[]);
  const summary = rows.find(r=>'pass_count' in r);
  console.log(JSON.stringify({ migrations: files.length, summary, failures: rows.filter(r=>r.result==='FAIL') }));
  if (!summary || Number(summary.fail_count)!==0) process.exitCode=1;
} catch (error) { console.error(error.message, error.code??''); process.exitCode=1; }
finally { await db.close(); }