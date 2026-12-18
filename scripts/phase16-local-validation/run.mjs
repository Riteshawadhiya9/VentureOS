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
  const migrations = path.join(root, 'supabase/migrations');
  for (const file of fs.readdirSync(migrations).filter(f => f.endsWith('.sql') && f <= '20261216024848_phase16_secure_copilot_rag_foundation.sql').sort()) {
    await db.exec(read(path.join(migrations, file)));
    console.log('Applied locally', file);
  }
  await db.exec(read(path.join(here, 'seed.sql')));
  const results = await db.exec(read(path.join(root, 'supabase/tests/phase16_rag_regression.sql')));
  const rows = results.flatMap(result => result.rows ?? []);
  const summary = rows.find(row => 'pass_count' in row);
  const failures = rows.filter(row => row.result === 'FAIL');
  console.log(JSON.stringify({ summary, failures }, null, 2));
  if (!summary || Number(summary.pass_count) !== 63 || Number(summary.fail_count) !== 0) process.exitCode = 1;
} catch (error) {
  console.error(error.message, error.code ?? '');
  process.exitCode = 1;
} finally {
  await db.close();
}
