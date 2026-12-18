import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac, createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
function load(file, mocks = {}, env = {}) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: name => mocks[name] ?? require(name), Buffer, Request, Response,
    AbortSignal, Date, process: { env }, console: { info() {}, error() {} } });
  return exports;
}
const signatures = load("./razorpay-signatures.ts");
const secret = "synthetic-webhook-secret";
const webhookFile = "../../app/api/payments/razorpay/webhook/route.ts";
const workerFile = "../../app/api/internal/payments/razorpay/process/route.ts";
function setup(file, db, confirm = async () => ({ state: "fulfilled" })) {
  return load(file, {
    "@/lib/payments/razorpay-signatures": signatures,
    "@/lib/payments/razorpay-server": { razorpayTestConfig: () => ({ webhook: secret }),
      paymentAdmin: () => db, confirmCapturedOrder: confirm },
  }, { RAZORPAY_TEST_WORKER_SECRET: "x".repeat(40) });
}
function request(raw, sig = createHmac("sha256", secret).update(raw).digest("hex")) {
  return new Request("http://localhost/webhook", { method: "POST", body: raw,
    headers: { "x-razorpay-event-id": "synthetic_event", "x-razorpay-signature": sig } });
}
const raw = '{ "event": "payment.captured", "payload": {"payment":{"entity":{"id":"pay_ABC","order_id":"order_ABC"}}} }';

test("receipt verifies raw bytes and acknowledges only after durable enqueue", async () => {
  let args;
  let resolve;
  const pending = new Promise(r => { resolve = r; });
  const route = setup(webhookFile, { rpc(name, a) { assert.equal(name, "enqueue_razorpay_webhook"); args = a;
    return { abortSignal() { return pending; } }; } });
  const response = route.POST(request(raw));
  await new Promise(r => setTimeout(r, 20));
  assert.equal(args.p_hash, createHash("sha256").update(raw).digest("hex"));
  resolve({ error: null });
  assert.equal((await response).status, 200);
  assert.equal((await route.POST(request(raw.replace(" ", ""), createHmac("sha256", secret).update(raw).digest("hex")))).status, 400);
});
test("receipt persistence failure returns retryable non-2xx", async () => {
  const route = setup(webhookFile, { rpc() { return { abortSignal: async () => ({ error: {} }) }; } });
  assert.equal((await route.POST(request(raw))).status, 503);
});
test("worker schedules retry after provider failure and rejects unauthorized callers", async () => {
  const calls = [];
  const db = { rpc(name, args) { calls.push([name, args]); return { abortSignal: async () =>
    name === "claim_razorpay_webhook" ? { data: { event: "e", token: "t", order: "o", payment: "p", hash: "h" } }
      : { data: true } }; } };
  const route = setup(workerFile, db, async () => { throw Error("synthetic failure"); });
  assert.equal((await route.POST(new Request("http://localhost", { method: "POST" }))).status, 404);
  const response = await route.POST(new Request("http://localhost", { method: "POST", headers: { authorization: "Bearer " + "x".repeat(40) } }));
  assert.equal(response.status, 200);
  assert.equal(calls[1][1].p_result, "retry");
});
test("worker failure to acknowledge leaves the lease for recovery", async () => {
  const db = { rpc(name) { return { abortSignal: async () => name === "claim_razorpay_webhook"
    ? { data: { event: "e", token: "t", order: "o", payment: "p", hash: "h" } } : { error: {} } }; } };
  const route = setup(workerFile, db);
  const response = await route.POST(new Request("http://localhost", { method: "POST", headers: { authorization: "Bearer " + "x".repeat(40) } }));
  assert.equal(response.status, 503);
});