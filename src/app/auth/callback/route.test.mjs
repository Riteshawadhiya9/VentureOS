import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function loadModule(path, requireModule) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const context = { exports: {}, URL, require: requireModule };
  vm.runInNewContext(code, context);
  return context.exports;
}

const routing = loadModule("../../../lib/auth/routing.ts");
const oauth = loadModule("../../../lib/auth/google-oauth.ts");

async function runCallback(query, { exchangeError = false, user = { email_confirmed_at: "now" } } = {}) {
  let exchanged = false;
  const modules = {
    "next/server": { NextResponse: { redirect: url => url.toString() } },
    "@/lib/auth/routing": routing,
    "@/lib/auth/google-oauth": oauth,
    "@/lib/supabase/server": { createSupabaseServerClient: async () => ({ auth: {
      exchangeCodeForSession: async () => { exchanged = true; return { error: exchangeError }; },
      getUser: async () => ({ data: { user } }),
    } }) },
  };
  const route = loadModule("./route.ts", name => modules[name]);
  const redirect = await route.GET({ url: `http://localhost:3000/auth/callback${query}` });
  return { redirect, exchanged };
}

test("Google callback exchanges the code and resolves roles through continue", async () => {
  const result = await runCallback("?code=synthetic");
  assert.equal(result.exchanged, true);
  assert.equal(result.redirect, "http://localhost:3000/auth/continue");
});

test("Google cancellation and exchange failure do not expose provider details", async () => {
  assert.equal((await runCallback("?error=access_denied&error_description=private")).redirect, "http://localhost:3000/sign-in?oauth=cancelled");
  assert.equal((await runCallback("?code=synthetic", { exchangeError: true })).redirect, "http://localhost:3000/sign-in?oauth=failed");
  assert.equal((await runCallback("?code=synthetic", { user: null })).redirect, "http://localhost:3000/sign-in?oauth=failed");
});

test("email callback retains safe destinations and rejects external redirects", async () => {
  assert.equal((await runCallback("?code=synthetic&next=/reset-password")).redirect, "http://localhost:3000/reset-password");
  assert.equal((await runCallback("?code=synthetic&next=//evil.example")).redirect, "http://localhost:3000/onboarding/role");
});
