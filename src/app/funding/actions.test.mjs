import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const filename = path.join(path.dirname(fileURLToPath(import.meta.url)), "actions.ts");
const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const member = "00000000-0000-4000-8000-000000000001";
const opportunity = "00000000-0000-4000-8000-000000000002";

function load({ user = { id: member, email_confirmed_at: "2026-12-13T00:00:00Z" }, role = "mentor", target = true, duplicate = false } = {}) {
  const calls = [];
  const query = (table) => {
    const filters = [];
    const chain = {
      select: () => chain,
      eq: (column, value) => { filters.push([column, value]); return chain; },
      maybeSingle: async () => {
        calls.push({ table, kind: "read", filters });
        if (table === "profiles") return { data: { role, onboarding_status: "complete" }, error: null };
        if (table === "funding_tracking") return { data: null, error: null };
        return { data: target ? { id: opportunity } : null, error: null };
      },
      insert: async (value) => { calls.push({ table, kind: "insert", value }); return { error: duplicate ? { code: "23505" } : null }; },
      update: (value) => { calls.push({ table, kind: "update", value, filters }); return chain; },
      then: (resolve, reject) => Promise.resolve({ data: [{ opportunity_id: opportunity }], error: null }).then(resolve, reject),
    };
    return chain;
  };
  const client = { auth: { getUser: async () => ({ data: { user } }) }, from: query };
  const exports = {};
  const require = (name) => {
    if (name === "next/cache") return { revalidatePath() {} };
    if (name === "@/lib/supabase/server") return { createSupabaseServerClient: async () => client };
    if (name === "@/lib/auth/admin") return { hasAdminAccess: async () => false };
    if (name === "@/lib/funding/validation") return { fundingStatuses: ["saved", "planning", "applied", "closed"], officialFundingUrl: value => value, fundingFields: () => ({}) };
    throw new Error(`Unexpected module ${name}`);
  };
  vm.runInNewContext(code, { exports, require, console }, { filename });
  return { actions: exports, calls };
}

test("non-Admin cannot reach opportunity mutations", async () => {
  const { actions, calls } = load({ role: "mentor" });
  const form = new FormData(); form.set("operation", "create");
  const result = await actions.manageFundingOpportunity({ ok: false, message: "" }, form);
  assert.equal(result.ok, false);
  assert.equal(calls.some(call => call.table === "funding_opportunities"), false);
});

test("signed-out users cannot save and unpublished targets are rejected", async () => {
  const guest = load({ user: null });
  assert.equal((await guest.actions.toggleFundingSave(opportunity, { ok: false, message: "" })).ok, false);
  assert.equal(guest.calls.length, 0);
  const hidden = load({ target: false });
  const result = await hidden.actions.toggleFundingSave(opportunity, { ok: false, message: "" });
  assert.equal(result.ok, false);
  assert.equal(hidden.calls.some(call => call.kind === "insert"), false);
});

test("duplicate saves remain one owner-scoped row", async () => {
  const { actions, calls } = load({ duplicate: true });
  const result = await actions.toggleFundingSave(opportunity, { ok: false, message: "" });
  assert.equal(result.ok, true, `${result.message} ${JSON.stringify(calls)}`);
  assert.equal(result.saved, true);
  const inserts = calls.filter(call => call.kind === "insert");
  assert.equal(inserts.length, 1);
  assert.equal(inserts[0].value.user_id, member);
  assert.equal(inserts[0].value.opportunity_id, opportunity);
  assert.equal(inserts[0].value.status, "saved");
});

test("tracking updates include the authenticated owner and opportunity", async () => {
  const { actions, calls } = load();
  const form = new FormData(); form.set("status", "planning");
  const result = await actions.setFundingTrackingStatus(opportunity, { ok: false, message: "" }, form);
  assert.equal(result.ok, true, `${result.message} ${JSON.stringify(calls)}`);
  const update = calls.find(call => call.kind === "update");
  assert.equal(update.value.status, "planning");
  assert.deepEqual(update.filters, [["user_id", member], ["opportunity_id", opportunity]]);
});
