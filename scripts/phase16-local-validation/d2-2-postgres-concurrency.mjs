// Starts a disposable native PostgreSQL cluster. No DSN or hosted project is accepted.
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const bin = name => process.env.PG_BIN ? path.join(process.env.PG_BIN, name + (process.platform === 'win32' ? '.exe' : '')) : name;
function command(name, args) {
  const result = spawnSync(bin(name), args, { encoding: 'utf8', timeout: 120000, windowsHide: true });
  if (result.status !== 0) throw Error(name + ' unavailable or failed: ' + (result.error?.code ?? result.stderr?.trim() ?? 'unknown error'));
  return result.stdout.trim();
}
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/^\uFEFF/, '');
const check = (value, message) => { if (!value) throw Error(message); };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

let temp, dataDir, startAttempted = false;
const clients = [];
try {
  command('initdb', ['--version']);
  command('pg_ctl', ['--version']);
  const shared = command('pg_config', ['--sharedir']);
  for (const extension of ['vector', 'pgcrypto', 'btree_gist']) {
    check(fs.existsSync(path.join(shared, 'extension', extension + '.control')), 'Missing PostgreSQL extension ' + extension);
  }
  const tempRoot = fs.realpathSync(os.tmpdir());
  temp = fs.mkdtempSync(path.join(tempRoot, 'ventureos-d22-'));
  dataDir = path.join(temp, 'data');
  command('initdb', ['-D', dataDir, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--no-locale']);
  const port = await freePort();
  startAttempted = true;
  command('pg_ctl', ['-D', dataDir, '-l', path.join(temp, 'server.log'), '-o', '-h 127.0.0.1 -p ' + port, '-w', 'start']);
  async function connect() {
    const client = new pg.Client({ host: '127.0.0.1', port, user: 'postgres', database: 'postgres',
      options: '-c statement_timeout=15000 -c lock_timeout=12000', connectionTimeoutMillis: 5000 });
    await client.connect();
    clients.push(client);
    const actual = (await client.query("select current_setting('data_directory') as dir")).rows[0].dir;
    check(fs.realpathSync(actual) === fs.realpathSync(dataDir), 'Connected server is not the disposable cluster');
    return client;
  }
  const observer = await connect();
  await observer.query(read('scripts/phase16-local-validation/bootstrap.sql'));
  const migrations = fs.readdirSync(path.join(root, 'supabase/migrations')).filter(f => f.endsWith('.sql')).sort();
  check(migrations.length === 40, 'Expected exactly 40 migrations');
  for (const file of migrations) {
    try { await observer.query(read('supabase/migrations/' + file)); }
    catch (error) { throw Error(file + ': ' + error.message); }
  }
  console.log('Replayed', migrations.length, 'migrations in the disposable cluster');
  const a = await connect(), b = await connect();
  async function pair(first, second) {
    await a.query('begin'); await b.query('begin');
    let pending;
    try {
      const left = await first(a);
      pending = second(b).then(value => ({ value }), error => ({ error }));
      let blocked = false;
      for (let i = 0; i < 100; i++) {
        const row = (await observer.query('select $1::int = any(pg_blocking_pids($2::int)) as blocked', [a.processID, b.processID])).rows[0];
        if (row.blocked) { blocked = true; break; }
        await sleep(30);
      }
      check(blocked, 'Second session did not block on the first');
      await a.query('commit');
      const right = await pending;
      if (right.error) throw right.error;
      await b.query('commit');
      return [left, right.value];
    } catch (error) {
      await a.query('rollback').catch(() => {});
      if (pending) await pending;
      await b.query('rollback').catch(() => {});
      throw error;
    }
  }
  const ids = Array.from({ length: 4 }, () => randomUUID());
  const factor = randomUUID(), session = randomUUID();
  for (let i = 0; i < ids.length; i++) {
    await observer.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())', [ids[i], 'synthetic-' + i + '@example.invalid']);
    await observer.query("update public.profiles set role=$2,name='Synthetic',onboarding_status='complete' where user_id=$1", [ids[i], i === 3 ? 'admin' : 'talent']);
  }
  await observer.query("insert into auth.mfa_factors(id,user_id,factor_type,status) values($1,$2,'totp','verified')", [factor, ids[3]]);
  await observer.query("insert into auth.sessions(id,user_id,factor_id,aal) values($1,$2,$3,'aal2')", [session, ids[3], factor]);
  await observer.query('insert into private.admin_mfa_factors(user_id,factor_id) values($1,$2)', [ids[3], factor]);
  async function request(client, user, end = true) {
    const key = randomUUID();
    await client.query('set local role authenticated');
    await client.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)", [
      user, JSON.stringify({ sub: user, role: 'authenticated', aal: user === ids[3] ? 'aal2' : 'aal1', session_id: session }),
    ]);
    const result = (await client.query('select public.copilot_begin_request($1) r', [key])).rows[0].r;
    await client.query('reset role');
    if (result.allowed && end) await client.query('select public.copilot_end_request($1,$2,true)', [user, key]);
    return { ...result, key };
  }
  async function reset() {
    await observer.query('delete from private.copilot_request_leases; delete from private.copilot_user_usage; delete from private.copilot_daily_usage; delete from private.copilot_index_leases; delete from private.copilot_public_cache;');
    await observer.query('update private.copilot_provider_limits set cooldown_until=null,lease_id=null,lease_until=null');
    await observer.query('update private.copilot_budget_config set user_daily=1,admin_daily=2,global_daily=100,active_requests=20');
  }
  await reset();
  let [left, right] = await pair(c => request(c, ids[0]), c => request(c, ids[0]));
  check(left.allowed && !right.allowed, 'Per-user daily limit bypassed'); console.log('PASS concurrent per-user limit');
  await reset();
  [left, right] = await pair(c => request(c, ids[3]), c => request(c, ids[3]));
  check(left.allowed && right.allowed, 'MFA Admin allocation unavailable');
  await a.query('begin');
  const adminThird = await request(a, ids[3]); await a.query('commit');
  check(!adminThird.allowed, 'Admin daily limit bypassed'); console.log('PASS MFA Admin daily limit');
  await reset();
  await observer.query('update private.copilot_budget_config set global_daily=1');
  [left, right] = await pair(c => request(c, ids[0]), c => request(c, ids[1]));
  check(left.allowed && !right.allowed, 'Global limit bypassed'); console.log('PASS global limit across users');
  await reset();
  await a.query('begin');
  const rolled = await request(a, ids[0], false); await a.query('rollback');
  const counts = (await observer.query("select (select count(*) from private.copilot_user_usage) u,(select count(*) from private.copilot_request_leases) l,(select count(*) from private.copilot_daily_usage) d")).rows[0];
  check(rolled.allowed && Number(counts.u) === 0 && Number(counts.l) === 0 && Number(counts.d) === 0, 'Rollback leaked quota state');
  console.log('PASS atomic request rollback');
  await a.query('begin'); const active = await request(a, ids[0], false); await a.query('commit');
  check(active.allowed, 'Could not establish a request lease');
  const reserve = async (client, provider, tokens) => (await client.query(
    'select public.copilot_reserve_provider($1,$2,$3,$4,false) r', [ids[0], active.key, provider, tokens])).rows[0].r;
  const finish = async (client, provider, lease, outcome = 'success', delay = 1) =>
    client.query('select public.copilot_finish_provider($1,$2,$3,$4)', [provider, lease, outcome, delay]);
  await a.query('begin');
  const abandoned = await reserve(a, 'openrouter', 10);
  await a.query('rollback');
  const rolledProvider = (await observer.query("select (select count(*) from private.copilot_daily_usage where principal='openrouter') n, lease_id from private.copilot_provider_limits where provider='openrouter'")).rows[0];
  check(abandoned.allowed && Number(rolledProvider.n) === 0 && rolledProvider.lease_id === null, 'Provider rollback leaked capacity');
  console.log('PASS atomic provider rollback');
  await observer.query("update private.copilot_provider_limits set daily_requests=2,daily_tokens=150 where provider='gemini'");
  [left, right] = await pair(async c => { const r = await reserve(c, 'gemini', 100); await finish(c, 'gemini', r.leaseId); return r; },
    c => reserve(c, 'gemini', 100));
  check(left.allowed && !right.allowed, 'Token budget bypassed'); console.log('PASS concurrent provider token budget');
  await observer.query("delete from private.copilot_daily_usage where principal='gemini'");
  await observer.query("update private.copilot_provider_limits set daily_requests=1,daily_tokens=1000 where provider='gemini'");
  [left, right] = await pair(async c => { const r = await reserve(c, 'gemini', 10); await finish(c, 'gemini', r.leaseId); return r; },
    c => reserve(c, 'gemini', 10));
  check(left.allowed && !right.allowed, 'Provider request budget bypassed'); console.log('PASS provider request budget');
  await observer.query("update private.copilot_provider_limits set daily_requests=1,daily_tokens=1000 where provider='gemini-embedding'");
  [left, right] = await pair(async c => { const r = await reserve(c, 'gemini-embedding', 10); await finish(c, 'gemini-embedding', r.leaseId); return r; },
    c => reserve(c, 'gemini-embedding', 10));
  check(left.allowed && !right.allowed, 'Embedding budget bypassed'); console.log('PASS embedding quota');
  [left, right] = await pair(c => reserve(c, 'groq', 10), c => reserve(c, 'groq', 10));
  check(left.allowed && !right.allowed, 'Concurrent provider lease bypassed');
  await finish(observer, 'groq', left.leaseId, 'quota', 120);
  check(!(await reserve(observer, 'groq', 10)).allowed, 'Cooldown bypassed');
  await observer.query("update private.copilot_provider_limits set cooldown_until=now()-interval '1 second' where provider='groq'");
  check((await reserve(observer, 'groq', 10)).allowed, 'Cooldown did not recover'); console.log('PASS provider lease and cooldown recovery');
  const source = randomUUID(), chunk = randomUUID();
  await observer.query("insert into public.knowledge_sources(id,title,source_kind,visibility,status,ingestion_status,created_by) values($1,'Synthetic','platform_public','public','published','ready',$2)", [source, ids[3]]);
  await observer.query("insert into public.knowledge_chunks(id,source_id,source_version,chunk_index,start_offset,end_offset,content,embedding) values($1,$2,1,0,0,6,'Public',array_fill(1::real,array[768])::extensions.vector(768))", [chunk, source]);
  const index = async c => (await c.query('select public.copilot_begin_index($1,$2) r', [source, 'a'.repeat(64)])).rows[0].r;
  [left, right] = await pair(index, index);
  check(left.status === 'ok' && right.status === 'busy', 'Duplicate index lease granted'); console.log('PASS duplicate indexing exclusion');
  const evidence = [{ chunkId: chunk, sourceId: source, version: 1, hash: (await observer.query("select encode(sha256(convert_to('Public','UTF8')),'hex') h")).rows[0].h }];
  const put = c => c.query('select public.copilot_cache_put($1,$2,$3)', ['b'.repeat(64), { answer: 'Public', citations: [chunk] }, JSON.stringify(evidence)]);
  await pair(put, put);
  check(Number((await observer.query('select count(*) n from private.copilot_public_cache')).rows[0].n) === 1, 'Concurrent cache duplication');
  await observer.query("update public.knowledge_sources set status='revoked' where id=$1", [source]);
  check((await observer.query('select public.copilot_cache_get($1) r', ['b'.repeat(64)])).rows[0].r === null, 'Revoked cache remained accessible');
  console.log('PASS concurrent cache writes and revocation');
  check(!(await observer.query("select has_function_privilege('authenticated','public.copilot_reserve_provider(uuid,uuid,text,integer,boolean)','EXECUTE') ok")).rows[0].ok, 'API can reserve providers');
  check(!(await observer.query("select has_table_privilege('authenticated','private.copilot_daily_usage','UPDATE') ok")).rows[0].ok, 'API can alter counters');
  async function deniedAs(user, aal, sql, args = []) {
    await a.query('begin');
    try {
      await a.query('set local role authenticated');
      await a.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",
        [user, JSON.stringify({ sub: user, role: 'authenticated', aal, session_id: session })]);
      let denied = false;
      try { await a.query(sql, args); } catch (error) { if (error.code !== '42501') throw error; denied = true; }
      check(denied, 'Unauthorized operation succeeded');
    } finally { await a.query('rollback'); }
  }
  await deniedAs(ids[0], 'aal1', 'select public.copilot_usage_admin()');
  await deniedAs(ids[3], 'aal1', 'select public.copilot_usage_admin()');
  await deniedAs(ids[0], 'aal1', 'select public.copilot_reserve_provider($1,$2,$3,10,false)', [ids[0], active.key, 'gemini']);
  await deniedAs(ids[0], 'aal1', 'update private.copilot_daily_usage set requests=0');
  await a.query('begin'); await a.query('set local role authenticated');
  await a.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",
    [ids[3], JSON.stringify({ sub: ids[3], role: 'authenticated', aal: 'aal2', session_id: session })]);
  check(Boolean((await a.query('select public.copilot_usage_admin() r')).rows[0].r.day), 'MFA Admin cannot monitor');
  await a.query('rollback');
  console.log('PASS provider and counter privilege checks');
} catch (error) {
  console.error('BLOCKED/FAIL:', error.message);
  process.exitCode = 2;
} finally {
  for (const client of clients) await client.end().catch(() => {});
  let stopped = !startAttempted;
  if (startAttempted) {
    try { command('pg_ctl', ['-D', dataDir, '-m', 'fast', '-w', 'stop']); stopped = true; }
    catch { console.error('Cluster stop failed; leaving disposable directory:', temp); process.exitCode = 2; }
  }
  if (temp && stopped) {
    const resolved = fs.realpathSync(temp), parent = fs.realpathSync(os.tmpdir());
    check(path.dirname(resolved) === parent && path.basename(resolved).startsWith('ventureos-d22-'), 'Unsafe cleanup path');
    fs.rmSync(resolved, { recursive: true, force: true });
  }
}
