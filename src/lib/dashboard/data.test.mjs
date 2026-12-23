import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const directory = path.dirname(fileURLToPath(import.meta.url));

// Exercise the actual server loader with isolated Auth/PostgREST responses.
// These tests cover application behavior; live RLS verification is separate.
function setup({ role = "founder", signedIn = true, onboarding = "complete", profileError = null, failTable = null, saved = false } = {}) {
  const reads = [];
  let clientCreated = false;
  const userId = "00000000-0000-4000-8000-000000000001";
  const profile = { name: "Test member", role, onboarding_status: onboarding, avatar_path: null };
  const client = {
    auth: { getUser: async () => ({ data: { user: signedIn ? { id: userId } : null }, error: null }) },
    from(table) {
      let head = false;
      const query = new Proxy({}, {
        get(_target, key) {
          if (key === "then") return (resolve, reject) => {
            reads.push(table);
            const result = table === "profiles" ? { data: profile, error: profileError }
              : table === failTable ? { data: null, count: null, error: { code: "08006" } }
              : table.endsWith("_profiles") ? { data: null, error: null }
              : table === "saved_items" && saved && !head ? { data: [{ entity_id: "hidden-startup", entity_type: "startup", created_at: "2026-12-02T10:00:00Z" }], error: null }
              : { data: head ? null : [], count: 0, error: null };
            return Promise.resolve(result).then(resolve, reject);
          };
          return (...args) => { if (key === "select") head = Boolean(args[1]?.head); return query; };
        },
      });
      return query;
    },
  };
  const modules = {};
  const load = filename => {
    if (modules[filename]) return modules[filename].exports;
    const compiled = ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
    const moduleRecord = { exports: {} };
    modules[filename] = moduleRecord;
    const requireModule = name => {
      if (name === "server-only") return {};
      if (name === "next/navigation") return { redirect: location => { throw Object.assign(new Error("redirect"), { location }); }, notFound: () => { throw new Error("not-found"); } };
      if (name === "@/lib/supabase/server") return { createSupabaseServerClient: async () => { clientCreated = true; return client; } };
      if (name === "@/lib/auth/routing") return load(path.join(directory, "../auth/routing.ts"));
      if (name === "@/lib/profile/summaries") return load(path.join(directory, "../profile/summaries.ts"));
      throw new Error(`Unexpected dependency ${name}`);
    };
    vm.runInThisContext(`(function(require,module,exports){${compiled}\n})`, { filename })(requireModule, moduleRecord, moduleRecord.exports);
    return moduleRecord.exports;
  };
  return { getDashboard: load(path.join(directory, "data.ts")).getDashboard, reads, clientCreated: () => clientCreated };
}

test("unknown dashboard role fails before creating a client", async () => {
  const app = setup();
  await assert.rejects(app.getDashboard("admin"), /not-found/);
  assert.equal(app.clientCreated(), false);
});

test("guest is redirected without any profile or business reads", async () => {
  const app = setup({ signedIn: false });
  await assert.rejects(app.getDashboard("founder"), error => error.location === "/sign-in?next=%2Fdashboard%2Ffounder");
  assert.deepEqual(app.reads, []);
});

test("wrong role and incomplete onboarding cannot reach dashboard data", async () => {
  for (const [options, destination] of [[{ role: "investor" }, "/dashboard/investor"], [{ onboarding: "pending" }, "/onboarding/role"], [{ role: "admin" }, "/admin"]]) {
    const app = setup(options);
    await assert.rejects(app.getDashboard("founder"), error => error.location === destination);
    assert.deepEqual(app.reads, ["profiles"]);
  }
});

test("profile query failure fails closed instead of treating the account as onboarded", async () => {
  const app = setup({ profileError: { code: "08006" } });
  await assert.rejects(app.getDashboard("founder"), /workspace profile/);
  assert.deepEqual(app.reads, ["profiles"]);
});

test("all four authorized roles render real empty results as zero", async () => {
  for (const role of ["founder", "investor", "mentor", "talent"]) {
    const result = await setup({ role }).getDashboard(role);
    assert.equal(result.role, role);
    assert.equal(result.data.metrics.length, 4);
    assert.ok(result.data.metrics.every(metric => metric.value === 0 && metric.state === "ready"));
    assert.ok(result.data.panels.every(panel => panel.rows.length === 0));
  }
});

test("partial query failure is unavailable, never a fabricated zero", async () => {
  const result = await setup({ role: "talent", failTable: "applications" }).getDashboard("talent");
  const failed = result.data.metrics.find(metric => metric.label === "Active applications");
  assert.equal(failed.value, null);
  assert.equal(failed.state, "error");
  assert.equal(result.data.panels.find(panel => panel.id === "applications").state, "error");
  assert.equal(result.data.metrics.find(metric => metric.label === "Saved jobs").value, 0);
});

test("hidden saved startup stays visible as an unavailable bookmark without fabricated details", async () => {
  const result = await setup({ role: "investor", saved: true }).getDashboard("investor");
  const watchlist = result.data.panels.find(panel => panel.id === "watchlist");
  assert.equal(watchlist.state, "ready");
  assert.equal(watchlist.rows.length, 1);
  assert.equal(watchlist.rows[0].cells[0], "Startup no longer available");
  assert.equal(watchlist.rows[0].status, "unavailable");
});
