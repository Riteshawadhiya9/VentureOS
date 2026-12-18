import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("./google-oauth.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const context = { exports: {}, URL };
vm.runInNewContext(compiled, context);
const { googleCallbackUrl, oauthFailureCode, oauthErrorMessage } = context.exports;

test("Google uses the fixed same-origin callback", () => {
  assert.equal(googleCallbackUrl("http://localhost:3000"), "http://localhost:3000/auth/callback");
  assert.equal(googleCallbackUrl("https://example.com"), "https://example.com/auth/callback");
});

test("OAuth errors use only fixed public messages", () => {
  assert.equal(oauthFailureCode("access_denied"), "cancelled");
  assert.equal(oauthFailureCode("private provider detail"), "failed");
  assert.equal(oauthFailureCode(null), "failed");
  assert.match(oauthErrorMessage("cancelled"), /cancelled/);
  assert.match(oauthErrorMessage("failed"), /could not be completed/);
  assert.equal(oauthErrorMessage("private provider detail"), null);
});
