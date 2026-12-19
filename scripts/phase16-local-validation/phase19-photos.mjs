import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const read = file => fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
const db = await PGlite.create({ extensions: { vector, pgcrypto, btree_gist } });
try {
  await db.exec(read(path.join(here, "bootstrap.sql")));
  const dir = path.join(root, "supabase/migrations");
  const files = fs.readdirSync(dir).filter(file => file.endsWith(".sql")).sort();
  for (const file of files) await db.exec(read(path.join(dir, file)));
  const results = await db.exec(read(path.join(root, "supabase/tests/phase19_profile_photos.sql")));
  const checks = results.flatMap(result => result.rows ?? []).filter(row => "passed" in row);
  console.log(JSON.stringify({ migrations: files.length, passed: checks.filter(row => row.passed).length,
    failed: checks.filter(row => !row.passed) }, null, 2));
  if (checks.length !== 11 || checks.some(row => !row.passed)) process.exitCode = 1;
} catch (error) {
  console.error(error.message, error.code ?? "");
  process.exitCode = 1;
} finally { await db.close(); }
