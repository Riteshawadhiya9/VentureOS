import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
if (process.env.GITHUB_ACTIONS !== 'true' || process.env.PHASE16_RUNNER_ENVIRONMENT !== 'github-hosted')
  throw Error('This destructive synthetic harness requires a disposable GitHub-hosted runner.');
const container = process.env.PHASE16_POSTGRES_CONTAINER ?? '';
const image = 'pgvector/pgvector:1.0.0-pg17-bookworm';
if (!/^[a-f0-9]{12,64}$/.test(container)) throw Error('A disposable Docker service container ID is required.');
const inspect = spawnSync('docker', ['inspect', '--format', '{{.Config.Image}}', container], { encoding: 'utf8' });
if (inspect.status !== 0 || inspect.stdout.trim() !== image) throw Error('Unexpected database container image.');
const args = ['exec', '-i', container, 'psql', '-U', 'postgres', '-d', 'postgres', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1'];
function sql(input) {
  const result = spawnSync('docker', args, { input, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 120000 });
  if (result.status !== 0) throw Error('Local psql failed: ' + (result.stderr || result.error?.message || 'unknown error'));
  return result.stdout.trim();
}
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/^\uFEFF/, '');
const migrationDir = 'supabase/migrations';
const migrations = fs.readdirSync(path.join(root, migrationDir))
  .filter(file => file.endsWith('.sql') && file <= '20261216024848_phase16_secure_copilot_rag_foundation.sql').sort();
if (migrations.length !== 33 || migrations.at(-1) !== '20261216024848_phase16_secure_copilot_rag_foundation.sql')
  throw Error('Expected exactly 33 migrations through Phase 16.');
sql(read('scripts/phase16-local-validation/bootstrap.sql'));
for (const file of migrations) {
  sql(read(migrationDir + '/' + file));
  console.log('Replayed', file);
}
sql(read('scripts/phase16-local-validation/seed.sql'));
const regression = sql(read('supabase/tests/phase16_rag_regression.sql'));
const passes = (regression.match(/\|PASS$/gm) ?? []).length;
if (passes !== 63 || !regression.endsWith('63|0') || /\|FAIL$/m.test(regression))
  throw Error('Phase 16 regression did not return 63 PASS and 0 FAIL.');
console.log('Phase 16 regression: 63 PASS, 0 FAIL');

const owner = '10000000-0000-0000-0000-000000000001';
const outsider = '10000000-0000-0000-0000-000000000002';
const admin = '10000000-0000-0000-0000-000000000003';
const document = '30000000-0000-0000-0000-000000000001';
const publicSource = '40000000-0000-0000-0000-000000000001';
const privateSource = '40000000-0000-0000-0000-000000000002';
const conversation = '50000000-0000-0000-0000-000000000001';
const auth = user => "set role authenticated; set request.jwt.claim.sub='" + user + "'; set request.jwt.claim.role='authenticated';";
const service = "reset role; set role service_role; set request.jwt.claim.role='service_role';";
const chunks = JSON.stringify([{chunk_index: 0, page_number: 1, start_offset: 0, end_offset: 14,
  content: 'Synthetic text', embedding: [1, ...Array(767).fill(0)]}]);
const index = (source, version) => "public.replace_knowledge_source_index('" + source + "'," + version + ",repeat('a',64),$json$" + chunks + "$json$::jsonb)";
function check(condition, message) { if (!condition) throw Error(message); }

// Each instance keeps its own psql connection and PostgreSQL backend alive.
class Session {
  constructor() {
    this.child = spawn('docker', ['exec', '-i', container, 'stdbuf', '-oL', ...args.slice(3)], { stdio: ['pipe', 'pipe', 'pipe'] });
    this.child.stdin.on('error', error => this.fail(error));
    this.buffer = ''; this.errors = ''; this.pending = null; this.closed = false;
    this.child.stdout.setEncoding('utf8');
    this.child.stderr.setEncoding('utf8');
    this.child.stdout.on('data', text => {
      this.buffer += text;
      if (!this.pending) return;
      const marker = this.pending.marker + '\n';
      const end = this.buffer.indexOf(marker);
      if (end < 0) return;
      const output = this.buffer.slice(0, end).trim();
      this.buffer = this.buffer.slice(end + marker.length);
      const pending = this.pending; this.pending = null;
      clearTimeout(pending.timer); pending.resolve(output);
    });
    this.child.stderr.on('data', text => { this.errors += text; });
    this.child.on('error', error => this.fail(error));
    this.child.on('exit', code => { this.closed = true; this.fail(Error('psql session exited ' + code + ': ' + this.errors)); });
  }
  fail(error) {
    if (this.pending) {
      clearTimeout(this.pending.timer);
      this.pending.reject(error); this.pending = null;
    }
  }
  query(statement) {
    if (this.pending || this.closed) return Promise.reject(Error('Session unavailable'));
    return new Promise((resolve, reject) => {
      const marker = 'DONE_' + randomUUID().replaceAll('-', '');
      const timer = setTimeout(() => { this.fail(Error('Session timed out')); this.close(); }, 25000);
      this.pending = { marker, timer, resolve, reject };
      this.child.stdin.write(statement + '\n\\echo ' + marker + '\n');
    });
  }
  close() { this.child.stdin.end(); this.child.kill(); }
}
const sessions = [];
function session() { const s = new Session(); sessions.push(s); return s; }
async function waitBlocked(name) {
  for (let i = 0; i < 100; i++) {
    if (sql("select count(*) from pg_stat_activity where application_name='" + name +
      "' and cardinality(pg_blocking_pids(pid))>0;") === '1') return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw Error('Expected lock wait was not observed: ' + name);
}
function expectFailure(statement, message) {
  return "do $test$ begin begin perform " + statement +
    "; raise exception 'Unexpected success'; exception when raise_exception then if sqlerrm <> '" +
    message + "' then raise; end if; end; end $test$;";
}
try {
  sql("insert into public.knowledge_sources(id,title,source_kind,visibility,status,ingestion_status,created_by) values ('" +
    publicSource + "','Synthetic public','platform_public','public','draft','pending','" + admin + "');");
  const a = session(), b = session();
  await a.query("set statement_timeout='20s'; set application_name='phase16-ingest-a'; begin; " + service +
    ' select ' + index(publicSource, 1) + ';');
  const blocked = b.query("set statement_timeout='20s'; set application_name='phase16-ingest-b'; begin; " +
    service + expectFailure(index(publicSource, 1), 'Source version changed; retry ingestion') + ' commit;');
  // Attach a rejection handler immediately while the second session waits.
  blocked.catch(() => {});
  await waitBlocked('phase16-ingest-b');
  await a.query('commit;');
  await blocked;
  check(sql("select source_version||':'||(select count(*) from public.knowledge_chunks where source_id='" +
    publicSource + "') from public.knowledge_sources where id='" + publicSource + "';") === '2:1',
    'Duplicate ingestion was not rejected.');
  console.log('Concurrent duplicate ingestion: PASS');

  sql("insert into public.knowledge_sources(id,title,source_kind,visibility,owner_id,document_id,created_by) values ('" +
    privateSource + "','Synthetic private','private_document','private','" + owner + "','" + document + "','" + owner + "'); " +
    auth(owner) + " select public.copilot_set_private_source_consent('" + privateSource + "',true); " +
    service + ' select ' + index(privateSource, 1) + ';');
  await a.query('reset role; begin; ' + auth(owner) + " select public.copilot_revoke_private_source('" + privateSource + "');");
  const revoked = b.query("reset role; begin; " + service +
    expectFailure(index(privateSource, 2), 'Source unavailable') + ' commit;');
  revoked.catch(() => {});
  await waitBlocked('phase16-ingest-b');
  await a.query('commit;');
  await revoked;
  check(sql("select status||':'||(select count(*) from public.knowledge_chunks where source_id='" +
    privateSource + "') from public.knowledge_sources where id='" + privateSource + "';") === 'revoked:0',
    'Revoked source retained chunks.');
  console.log('Concurrent revocation and indexing: PASS');

  // Start five requests below the daily limit, independent of minute rollover.
  sql("insert into private.copilot_request_quotas(user_id,minute_window,minute_count,utc_day,daily_count) values ('" + owner + "',date_trunc('minute',now()),0,(now() at time zone 'UTC')::date,35);");
  const quota = await Promise.all(Array.from({length: 10}, async () => {
    const s = session();
    return s.query(auth(owner) + ' select public.consume_copilot_quota();');
  }));
  check(quota.filter(x => x === 't').length === 5 && quota.filter(x => x === 'f').length === 5,
    'Concurrent quota did not admit exactly five requests.');
  check(sql("select daily_count from private.copilot_request_quotas where user_id='" + owner + "';") === '40', 'Daily quota count is incorrect.');
  console.log('Concurrent quota: 5 allowed, 5 denied');

  sql("insert into public.copilot_conversations(id,owner_id,title) values ('" + conversation + "','" + owner + "','Synthetic conversation');");
  const [own, other] = await Promise.all([
    a.query('reset role; ' + auth(owner) + " select count(*) from public.copilot_conversations where id='" + conversation + "';"),
    b.query('reset role; ' + auth(outsider) + " select count(*) from public.copilot_conversations where id='" + conversation + "';")
  ]);
  check(own === '1' && other === '0', 'Conversation isolation failed.');
  console.log('Independent-session conversation isolation: PASS');
} finally {
  for (const s of sessions) s.close();
}
