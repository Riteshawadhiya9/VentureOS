import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("./website.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const context = { exports: {}, URL };
vm.runInNewContext(compiled, context);
const { safeStartupWebsite } = context.exports;

test("startup websites accept HTTPS links without credentials", () => {
  assert.equal(safeStartupWebsite("https://example.org/about"), "https://example.org/about");
});
test("startup websites reject unsafe schemes and credential-bearing URLs", () => {
  for (const value of [null, "javascript:alert(1)", "http://example.org", "https://user@example.org", "https://example.org/a b"]) {
    assert.equal(safeStartupWebsite(value), null);
  }
});
