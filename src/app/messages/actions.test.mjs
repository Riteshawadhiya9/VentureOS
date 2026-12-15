import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const filename = path.join(path.dirname(fileURLToPath(import.meta.url)), "actions.ts");
const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const conversation = "00000000-0000-4000-8000-000000000001";
const member = "00000000-0000-4000-8000-000000000002";
const cursorId = "00000000-0000-4000-8000-000000000003";
const cursorAt = "2026-12-15T10:00:00.000Z";

function load({ data = [], error = null, user = { id: member, email_confirmed_at: cursorAt } } = {}) {
  const calls = [];
  const query = {
    select(value) { calls.push(["select", value]); return this; },
    eq(column, value) { calls.push(["eq", column, value]); return this; },
    or(value) { calls.push(["or", value]); return this; },
    order(column, options) { calls.push(["order", column, options]); return this; },
    limit(value) { calls.push(["limit", value]); return this; },
    then(resolve, reject) { return Promise.resolve({ data, error }).then(resolve, reject); },
  };
  const client = {
    auth: { getUser: async () => ({ data: { user } }) },
    from(table) { calls.push(["from", table]); return query; },
    async rpc(name, args) { calls.push(["rpc", name, args]); return { data: cursorAt, error: null }; },
  };
  const exports = {};
  const require = name => {
    if (name === "@/lib/supabase/server") return { createSupabaseServerClient: async () => client };
    if (name === "next/cache") return { revalidatePath() {} };
    throw new Error(`Unexpected module ${name}`);
  };
  vm.runInNewContext(code, { exports, require, console }, { filename });
  return { actions: exports, calls };
}

test("older-message keyset uses stable timestamp and ID ordering and returns unique page rows", async () => {
  const rows = Array.from({ length: 51 }, (_, index) => ({
    id: `00000000-0000-4000-8000-${String(index + 10).padStart(12, "0")}`,
    conversation_id: conversation, sender_id: member, body: `message ${index}`,
    created_at: cursorAt, client_key: null,
  })).reverse();
  const { actions, calls } = load({ data: rows });
  const result = await actions.loadOlderMessages(conversation, cursorAt, cursorId);
  assert.equal(result.ok, true);
  assert.equal(result.hasMore, true);
  assert.equal(result.rows.length, 50);
  assert.deepEqual(result.rows.map(row => row.id), rows.slice(0, 50).reverse().map(row => row.id));
  assert.ok(calls.some(call => call[0] === "or" && call[1].includes(`created_at.lt.${cursorAt}`) && call[1].includes(`id.lt.${cursorId}`)));
  assert.ok(calls.some(call => call[0] === "limit" && call[1] === 51));
});

test("malformed history cursors fail before any database access", async () => {
  const { actions, calls } = load();
  const result = await actions.loadOlderMessages(conversation, "2026-12-15,anything", cursorId);
  assert.equal(result.ok, false);
  assert.equal(calls.length, 0);
});

test("read receipts RPC receives only caller-selected message IDs", async () => {
  const { actions, calls } = load();
  const result = await actions.markMessagesRead(conversation, [cursorId]);
  assert.equal(result.ok, true);
  const rpc = calls.find(call => call[0] === "rpc");
  assert.equal(rpc[1], "mark_conversation_read");
  assert.equal(rpc[2].p_conversation_id, conversation);
  assert.equal(rpc[2].p_message_ids[0], cursorId);
});

test("empty read page is a no-op and does not advance the cursor", async () => {
  const { actions, calls } = load();
  const result = await actions.markMessagesRead(conversation, []);
  assert.equal(result.ok, true);
  assert.equal(calls.some(call => call[0] === "rpc"), false);
});
