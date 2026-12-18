// Start only the local Testing app. Never load production credentials into Next.js.
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { spawn } from "node:child_process";

const testing = parseEnv(readFileSync(".env.testing.local", "utf8"));
if (testing.NEXT_PUBLIC_SUPABASE_URL !== "https://pfqiqtftlzzotprljjin.supabase.co")
  throw new Error("Testing project required");
if (testing.RAZORPAY_TEST_MODE_ENABLED === "true" && !testing.RAZORPAY_TEST_KEY_ID?.startsWith("rzp_test_"))
  throw new Error("A Razorpay Test Mode key is required");

const env = {};
for (const [key, value] of Object.entries(process.env)) {
  if (/^(path|pathext|systemroot|windir|comspec|temp|tmp|userprofile|appdata|localappdata|home|programfiles|number_of_processors|processor_architecture)$/i.test(key))
    env[key] = value;
}
// Next.js otherwise reads these files for keys absent from the process environment.
for (const file of [".env", ".env.local", ".env.development", ".env.development.local"]) {
  if (existsSync(file)) for (const key of Object.keys(parseEnv(readFileSync(file, "utf8")))) env[key] = "";
}
Object.assign(env, testing, { NODE_ENV: "development", VENTUREOS_BUILD_DIR: ".next-phase18-webhook", NEXT_TELEMETRY_DISABLED: "1" });
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", "3108"],
  { env, stdio: "inherit", windowsHide: true });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => { app.kill(); process.exit(); });
app.on("exit", code => { process.exitCode = code ?? 1; });