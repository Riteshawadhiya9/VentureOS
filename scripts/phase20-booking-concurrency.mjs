import { Client } from "pg";
import { randomUUID } from "node:crypto";

// Requires a disposable, fully migrated local database with this exact name.
const config = { host: "127.0.0.1", port: Number(process.env.PHASE20_LOCAL_PORT || 55439),
  user: "postgres", database: "ventureos_phase20_test" };
const clients = [];
async function connect() {
  const c = new Client(config);
  await c.connect();
  clients.push(c);
  const { rows: [r] } = await c.query("select current_database() db, host(inet_server_addr()) addr");
  if (r.db !== config.database || r.addr !== "127.0.0.1") throw Error("Disposable local database required");
  return c;
}
const ids = Array.from({ length: 7 }, randomUUID);
const [requester, mentorA, mentorB, slotA, slotB, slotC, slotD] = ids;
let control, a, b, initialized = false;
async function beginAs(c) {
  await c.query("begin");
  await c.query("set local statement_timeout='15s'");
  await c.query("select set_config('request.jwt.claim.sub',$1,true)", [requester]);
}
async function reserve(c, kind, slot) {
  if (kind === "demo") {
    await c.query("set local role authenticated");
    return c.query("select public.manage_demo_booking('request',$1)", [slot]);
  }
  return c.query("select public.begin_razorpay_order($1,$2,null)", [requester, slot]);
}
async function race(first, second, firstSlot, secondSlot) {
  await beginAs(a);
  await reserve(a, first, firstSlot);
  await beginAs(b);
  const pid = (await b.query("select pg_backend_pid() pid")).rows[0].pid;
  const waiting = reserve(b, second, secondSlot).then(() => null, e => e);
  let blocked = false;
  for (let i = 0; i < 100; i++) {
    const { rows } = await control.query("select cardinality(pg_blocking_pids($1)) > 0 blocked", [pid]);
    if (rows[0].blocked) { blocked = true; break; }
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  if (!blocked) throw Error("Second session did not wait for the booking lock");
  await a.query("commit");
  const error = await waiting;
  await b.query("rollback");
  if (!error || !String(error.message).includes("overlapping session")) throw Error("Expected overlap denial");
  // Release only the reservation created by this race.
  if (first === "demo") {
    await beginAs(a);
    await a.query("set local role authenticated");
    await a.query("select public.manage_demo_booking('cancel',id) from public.demo_bookings where requester_id=$1 and status='requested'", [requester]);
    await a.query("commit");
  } else {
    await control.query("update public.razorpay_orders set state='expired' where requester_id=$1 and state in ('creating','created')", [requester]);
  }
  console.log(first + " / " + second + ": PASS");
}
try {
  control = await connect(); a = await connect(); b = await connect();
  const { rows: [state] } = await control.query("select enabled from private.demo_booking_config where singleton");
  if (state?.enabled !== false) throw Error("Demo mode must initially be disabled");
  await control.query("begin");
  for (const [id, role] of [[requester,"talent"],[mentorA,"mentor"],[mentorB,"mentor"]]) {
    await control.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())", [id,id+"@example.invalid"]);
    await control.query("update public.profiles set role=$2,onboarding_status='complete' where user_id=$1", [id,role]);
  }
  await control.query("insert into public.mentor_profiles(user_id) values($1),($2) on conflict do nothing", [mentorA,mentorB]);
  await control.query(`insert into public.mentor_slots(id,mentor_id,starts_at,ends_at) values
    ($1,$5,now()+interval '20 days',now()+interval '20 days 1 hour'),
    ($2,$6,now()+interval '20 days 30 minutes',now()+interval '20 days 90 minutes'),
    ($3,$5,now()+interval '21 days',now()+interval '21 days 1 hour'),
    ($4,$6,now()+interval '21 days 30 minutes',now()+interval '21 days 90 minutes')`,
    [slotA,slotB,slotC,slotD,mentorA,mentorB]);
  await control.query("update private.demo_booking_config set enabled=true where singleton");
  await control.query("commit"); initialized = true;
  await race("demo","demo",slotA,slotB);
  await race("paid","demo",slotC,slotD);
  await race("demo","paid",slotA,slotB);
} finally {
  if (a) await a.query("rollback").catch(() => {});
  if (b) await b.query("rollback").catch(() => {});
  if (control) {
    await control.query("rollback").catch(() => {});
    if (initialized) {
      await control.query("begin");
      await control.query("update private.demo_booking_config set enabled=false where singleton");
      await control.query("delete from public.notifications where entity_id in (select id from public.demo_bookings where requester_id=$1)", [requester]);
      await control.query("delete from public.demo_bookings where requester_id=$1", [requester]);
      await control.query("delete from public.razorpay_orders where requester_id=$1 and booking_id is null", [requester]);
      await control.query("delete from public.mentor_slots where id=any($1::uuid[])", [[slotA,slotB,slotC,slotD]]);
      await control.query("delete from auth.users where id=any($1::uuid[])", [[requester,mentorA,mentorB]]);
      await control.query("commit");
    }
  }
  await Promise.all(clients.map(c => c.end()));
}
