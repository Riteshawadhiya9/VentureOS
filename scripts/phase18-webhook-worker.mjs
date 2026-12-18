// Local Testing worker. Run separately from Next.js; restarting either process is safe.
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { setTimeout as sleep } from "node:timers/promises";

const env = parseEnv(readFileSync(".env.testing.local", "utf8"));
const secret = env.RAZORPAY_TEST_WORKER_SECRET;
if (env.NEXT_PUBLIC_SUPABASE_URL !== "https://pfqiqtftlzzotprljjin.supabase.co" ||
    env.RAZORPAY_TEST_MODE_ENABLED !== "true" || !secret || secret.length < 32)
  throw new Error("Testing worker configuration missing or invalid");
const once = process.argv.includes("--once");
let delay = 2000;
do {
  try {
    const response = await fetch("http://127.0.0.1:3108/api/internal/payments/razorpay/process", {
      method: "POST", headers: { Authorization: "Bearer " + secret }, redirect: "error",
      signal: AbortSignal.timeout(25000),
    });
    if (!response.ok) throw new Error("Worker request failed");
    const { outcome } = await response.json();
    delay = outcome === "idle" ? 15000 : 1000;
    if (once) { console.info(JSON.stringify({ time: new Date().toISOString(), outcome })); break; }
  } catch {
    console.error(JSON.stringify({ time: new Date().toISOString(), outcome: "worker_unavailable" }));
    if (once) { process.exitCode = 1; break; }
    delay = Math.min(delay * 2, 30000);
  }
  await sleep(delay);
} while (true);
