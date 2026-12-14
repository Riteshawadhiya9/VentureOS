/* eslint-disable @typescript-eslint/no-require-imports -- Isolated Node test compiles the TypeScript validator. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, "validation.ts"), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const moduleExports = {};
vm.runInNewContext(code, { exports: moduleExports }, { filename: "community/validation.ts" });

test("community text rejects blank and oversized submissions", () => {
  assert.equal(moduleExports.communityBody("  hello  ", 10000), "hello");
  assert.equal(moduleExports.communityBody(" \n ", 10000), null);
  assert.equal(moduleExports.communityBody("x".repeat(10001), 10000), null);
  assert.equal(moduleExports.communityReason("  abuse  "), "abuse");
  assert.equal(moduleExports.communityReason("no"), null);
});

test("community IDs and page input are bounded", () => {
  assert.equal(moduleExports.communityUuid("c0120000-0000-4000-8000-000000000001"), true);
  assert.equal(moduleExports.communityUuid("c0120000-0000-4000-8000-000000000001x"), false);
  assert.equal(moduleExports.communityPage("-2"), 1);
  assert.equal(moduleExports.communityPage("5000"), 1000);
  assert.equal(moduleExports.communityPage(["2", "3"]), 1);
});
