import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("./routing.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const context = { exports: {}, URL };
vm.runInNewContext(compiled, context);
const { safeNext, destination } = context.exports;

test("accepts local callback destinations", () => {
  assert.equal(safeNext("/messages?conversation=123"), "/messages?conversation=123");
  assert.equal(destination({ role: "mentor", onboarding_status: "complete" }), "/dashboard/mentor");
});

test("rejects external and normalized protocol-relative callback destinations", () => {
  for (const path of ["https://example.com", "//example.com", "/\\example.com", "/a/..//example.com", "/%2e%2e//example.com", "/\n/example.com"]) {
    assert.equal(safeNext(path), null);
  }
});
