import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function compile(path, requireModule = () => ({})) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const context = { exports: {}, URL, require: requireModule, process: { env: {
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-only",
  } } };
  vm.runInNewContext(code, context);
  return context.exports;
}

const routing = compile("./routing.ts");

async function access(path, profile, allowed = false, signedIn = true) {
  const client = {
    auth: { getUser: async () => ({ data: { user: signedIn ? { id: "test", email_confirmed_at: "now" } : null } }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: profile }) }) }) }),
    rpc: async name => ({ data: name === "admin_access_status" && allowed, error: null }),
  };
  const response = { cookies: { getAll: () => [] } };
  const next = { next: () => response, redirect: url => ({ location: url.pathname, cookies: { set() {} } }) };
  const middleware = compile("../supabase/middleware.ts", name => {
    if (name === "next/server") return { NextResponse: next };
    if (name === "@supabase/ssr") return { createServerClient: () => client };
    if (name === "@/lib/auth/routing") return routing;
    return {};
  });
  const url = new URL(path, "http://localhost:3000");
  return middleware.refreshSupabaseSession({ url: url.toString(), nextUrl: url });
}

test("authenticated non-admin cannot enter Admin or another role dashboard", async () => {
  const profile = { role: "talent", onboarding_status: "complete" };
  assert.equal((await access("/admin", profile)).location, "/startups");
  assert.equal((await access("/dashboard/founder", profile)).location, "/dashboard/talent");
});

test("Admin access requires the database MFA gate", async () => {
  const profile = { role: "admin", onboarding_status: "complete" };
  assert.equal((await access("/admin", profile, false)).location, "/mfa");
  assert.equal((await access("/admin", profile, true)).location, undefined);
});

test("incomplete onboarding and signed-out sessions cannot enter dashboards", async () => {
  assert.equal((await access("/dashboard/talent", { role: "talent", onboarding_status: "pending" })).location, "/onboarding/role");
  assert.equal((await access("/admin", null, false, false)).location, "/sign-in");
});
