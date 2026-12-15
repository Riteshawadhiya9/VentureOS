import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const roles = ["founder", "investor", "mentor", "talent", "admin2"];
const expectedRoute = { founder: "/dashboard/founder", investor: "/dashboard/investor", mentor: "/dashboard/mentor", talent: "/dashboard/talent", admin2: "/admin" };
const fields = Object.fromEntries(roles.map(role => [role, {
  email: `VOS_TEST_${role.toUpperCase()}_EMAIL`,
  password: `VOS_TEST_${role.toUpperCase()}_PASSWORD`,
}]));
const sessions = new Map();

function parseEnv(contents) {
  const values = {};
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
  }
  return values;
}

async function readOptionalEnv(path) {
  try { return parseEnv(await readFile(path, "utf8")); }
  catch { return {}; }
}

const appEnv = await readOptionalEnv(".env.local");
const testEnv = await readOptionalEnv(".env.testing.local");
const config = { ...appEnv, ...testEnv, ...process.env };
const baseUrl = config.TESTING_APP_URL || "http://localhost:3003";
const testingProjectUrl = "https://pfqiqtftlzzotprljjin.supabase.co";
const parsedBase = new URL(baseUrl);
if (!new Set(["localhost", "127.0.0.1", "::1"]).has(parsedBase.hostname) || parsedBase.protocol !== "http:") {
  throw new Error("The browser harness only permits the local HTTP Testing server.");
}
if (config.VOS_TESTING_PROJECT_URL !== testingProjectUrl) {
  throw new Error("The account file must pin the approved VentureOS-Testing project.");
}
function requireRole(role) {
  if (!roles.includes(role)) throw new Error(`Choose one of: ${roles.join(", ")}.`);
}

async function createSession(role) {
  requireRole(role);
  const missing = Object.values(fields[role]).filter(name => !config[name]);
  if (missing.length) throw new Error(`Populate the ignored .env.testing.local account fields before login: ${missing.join(", ")}`);
  if (sessions.has(role)) return sessions.get(role);
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  const session = { context, page };
  sessions.set(role, session);
  const supabaseHosts = new Set();
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.hostname.endsWith(".supabase.co")) {
      supabaseHosts.add(url.hostname);
      if (url.hostname !== "pfqiqtftlzzotprljjin.supabase.co") {
        await route.abort();
        return;
      }
    }
    await route.continue();
  });
  try {
    await page.goto(new URL("/sign-in", baseUrl).toString());
    await page.getByLabel("Email address").fill(config[fields[role].email]);
    await page.locator('input[autocomplete="current-password"]').fill(config[fields[role].password]);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForFunction(route => window.location.pathname === route, expectedRoute[role], { timeout: 45_000 });
  } catch {
    await context.close();
    sessions.delete(role);
    throw new Error("Testing sign-in failed. Credentials were not logged.");
  }
  if (new URL(page.url()).pathname !== expectedRoute[role]) {
    await context.close();
    sessions.delete(role);
    throw new Error("Login did not reach the expected role page. Review the Testing auth result; credentials were not logged.");
  }
  if (supabaseHosts.size !== 1 || !supabaseHosts.has("pfqiqtftlzzotprljjin.supabase.co")) {
    await context.close();
    sessions.delete(role);
    throw new Error("Browser traffic did not confirm the pinned VentureOS-Testing Supabase host.");
  }
  await page.bringToFront();
  return session;
}

const browser = await chromium.launch({ headless: false });
let activeRole = null;
const cli = createInterface({ input, output, prompt: "testing-browser> " });
output.write("Testing browser ready. Commands: login <role>, sessions <role...>, switch <role>, open <path>, logout [role], list, quit\n");

async function logout(role) {
  requireRole(role);
  const session = sessions.get(role);
  if (!session) { output.write(`${role}: no active session\n`); return; }
  await session.page.evaluate(async () => fetch("/auth/sign-out", { method: "POST", redirect: "manual" }));
  await session.page.goto(new URL("/sign-in", baseUrl).toString());
  await session.context.close();
  sessions.delete(role);
  if (activeRole === role) activeRole = null;
  output.write(`${role}: signed out and isolated browser context closed\n`);
}

try {
  for await (const line of cli) {
    const [command, ...args] = line.trim().split(/\s+/);
    try {
      if (command === "login") {
        const role = args[0]; requireRole(role);
        await createSession(role); activeRole = role; output.write(`${role}: signed in in an isolated context\n`);
      } else if (command === "sessions") {
        const requested = args.length ? args : roles;
        requested.forEach(requireRole);
        await Promise.all(requested.map(createSession));
        activeRole = requested.at(-1) ?? null;
        output.write(`Active independent contexts: ${requested.join(", ")}\n`);
      } else if (command === "switch") {
        const role = args[0]; requireRole(role);
        const session = sessions.get(role) ?? await createSession(role);
        activeRole = role; await session.page.bringToFront(); output.write(`Switched to ${role}\n`);
      } else if (command === "open") {
        if (!activeRole) throw new Error("Select a role context first.");
        const session = sessions.get(activeRole);
        const target = new URL(args[0] || "/messages", baseUrl);
        if (target.origin !== parsedBase.origin || !target.pathname.startsWith("/")) throw new Error("Only local VentureOS routes are allowed.");
        await session.page.goto(target.toString()); output.write(`${activeRole}: opened ${target.pathname}\n`);
      } else if (command === "logout") {
        const role = args[0] || activeRole;
        if (!role) throw new Error("Select a role context first.");
        await logout(role);
      } else if (command === "list") {
        output.write(`Active: ${activeRole || "none"}; contexts: ${[...sessions.keys()].join(", ") || "none"}\n`);
      } else if (command === "quit") break;
      else if (command) output.write("Commands: login <role>, sessions <role...>, switch <role>, open <path>, logout [role], list, quit\n");
    } catch (error) {
      output.write(`${error instanceof Error ? error.message : "Browser operation failed."}\n`);
    }
    cli.prompt();
  }
} finally {
  cli.close();
  await Promise.all([...sessions.values()].map(session => session.context.close()));
  await browser.close();
}
