import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const appRoot = path.resolve("src/app");
const baseUrl = process.env.VENTUREOS_DEMO_URL || "http://127.0.0.1:3000";
const pagePaths = [];
const apiPaths = [];

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
      continue;
    }
    if (entry.name !== "page.tsx" && entry.name !== "route.ts") continue;
    const relative = path.relative(appRoot, path.dirname(fullPath));
    const segments = relative === "." ? [] : relative.split(path.sep);
    const normalized = segments
      .filter((segment) => !(segment.startsWith("(") && segment.endsWith(")")))
      .map((segment) => segment.startsWith("[") ? "sample-record" : segment);
    const routePath = `/${normalized.join("/")}`.replace(/\/$/, "") || "/";
    if (entry.name === "route.ts" && routePath.startsWith("/api/")) apiPaths.push(routePath);
    else pagePaths.push(routePath);
  }
}

walk(appRoot);
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();
const blockedExternalRequests = [];
const supabaseAttempts = [];
const pageFailures = [];
await context.route("**/*", async (route) => {
  const url = new URL(route.request().url());
  if (url.origin !== new URL(baseUrl).origin) {
    const requestSummary = `${route.request().method()} ${url.origin}${url.pathname}`;
    blockedExternalRequests.push(requestSummary);
    if (/(supabase\.co|supabase\.in|supabase\.net)$/i.test(url.hostname)) supabaseAttempts.push(requestSummary);
    await route.abort();
    return;
  }
  await route.continue();
});

try {
  for (const routePath of [...new Set(pagePaths)]) {
    const response = await page.goto(new URL(routePath, baseUrl).toString(), { waitUntil: "domcontentloaded" });
    const body = await page.locator("body").innerText();
    if (response?.status() !== 200 || !body.includes("Isolated interview demo") || await page.locator("form, input[type='file']").count() !== 0) {
      pageFailures.push({ routePath, status: response?.status(), demoBanner: body.includes("Isolated interview demo") });
    }
  }

  for (const [routePath, expectedTitle] of [
    ["/dashboard/founder", "Founder dashboard"],
    ["/dashboard/investor", "Investor dashboard"],
    ["/dashboard/mentor", "Mentor dashboard"],
    ["/dashboard/talent", "Talent dashboard"],
    ["/sign-in", "Sign-in is disabled"],
    ["/sign-up", "Sign-up is disabled"],
  ]) {
    await page.goto(new URL(routePath, baseUrl).toString(), { waitUntil: "domcontentloaded" });
    assert.ok((await page.locator("body").innerText()).includes(expectedTitle), `${routePath} must show its expected demo state`);
  }

  for (const routePath of [...new Set(apiPaths)]) {
    for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]) {
      const response = await context.request.fetch(new URL(routePath, baseUrl).toString(), {
        method,
        data: method === "GET" || method === "OPTIONS" ? undefined : { synthetic: true },
      });
      assert.equal(response.status(), 503, `${method} ${routePath} must be blocked`);
    }
  }

  const write = await context.request.post(new URL("/settings", baseUrl).toString(), { data: { synthetic: true } });
  assert.equal(write.status(), 405, "page writes and server actions must be blocked");
  const outsideHost = await context.request.get(baseUrl, { headers: { host: "demo.invalid" } });
  const expectedOutsideHostStatus = process.env.VERCEL === "1" ? 200 : 404;
  assert.equal(outsideHost.status(), expectedOutsideHostStatus, "host access must match local/Vercel demo mode");
  if (expectedOutsideHostStatus === 200) {
    assert.ok((await outsideHost.text()).includes("Isolated interview demo"), "Vercel host must receive only demo content");
  }
  assert.deepEqual(pageFailures, [], "every page route must render the isolated demo");
  assert.deepEqual(supabaseAttempts, [], "browser must not attempt Supabase requests");
  assert.deepEqual(blockedExternalRequests, [], "demo CSP must prevent all external asset requests");
  console.log(`PASS: ${new Set(pagePaths).size} page routes rendered fictional demo content.`);
  console.log(`PASS: ${new Set(apiPaths).size} API route(s) reject six HTTP methods.`);
  console.log(`PASS: non-API writes are rejected; Vercel host emulation is ${process.env.VERCEL === "1" ? "allowed" : "rejected"}.`);
  console.log(`PASS: browser network guard blocked ${blockedExternalRequests.length} external asset request(s).`);
} finally {
  await browser.close();
}
