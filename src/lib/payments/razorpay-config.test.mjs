import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("./razorpay-server.ts", import.meta.url), "utf8");
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
function config(env) {
  const exports = {};
  vm.runInNewContext(code, { exports, process: { env }, require: name => {
    if (name === "server-only") return {};
    if (name === "@/lib/supabase/admin" || name === "./razorpay-signatures") return {};
    return require(name);
  } });
  return exports.razorpayTestConfig();
}
const synthetic = {
  NEXT_PUBLIC_SUPABASE_URL: "https://pfqiqtftlzzotprljjin.supabase.co",
  RAZORPAY_TEST_KEY_ID: "rzp_test_synthetic",
  RAZORPAY_TEST_KEY_SECRET: "synthetic",
  RAZORPAY_TEST_WEBHOOK_SECRET: "synthetic",
};
test("payments require explicit opt-in even when test credentials exist", () => {
  assert.equal(config(synthetic), null);
  assert.equal(config({ ...synthetic, RAZORPAY_TEST_MODE_ENABLED: "false" }), null);
  assert.ok(config({ ...synthetic, RAZORPAY_TEST_MODE_ENABLED: "true" }));
});
test("production targets, live keys and missing secrets are rejected", () => {
  const enabled = { ...synthetic, RAZORPAY_TEST_MODE_ENABLED: "true" };
  assert.equal(config({ ...enabled, NEXT_PUBLIC_SUPABASE_URL: "https://example.invalid" }), null);
  assert.equal(config({ ...enabled, RAZORPAY_TEST_KEY_ID: "rzp_live_synthetic" }), null);
  assert.equal(config({ ...enabled, RAZORPAY_TEST_WEBHOOK_SECRET: "" }), null);
  assert.equal(config({ ...enabled, RAZORPAY_TEST_KEY_SECRET: "" }), null);
});