import { spawn } from "node:child_process";

const port = process.env.VENTUREOS_DEMO_PORT || "3000";
const isolatedEnv = {
  ...process.env,
  VENTUREOS_INTERVIEW_DEMO: "1",
  NEXT_TELEMETRY_DISABLED: "1",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:9",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "interview-demo-disabled",
  SUPABASE_URL: "",
  SUPABASE_SERVICE_ROLE_KEY: "",
  SUPABASE_SECRET_KEY: "",
  DATABASE_URL: "",
  GEMINI_API_KEY: "",
  GROQ_API_KEY: "",
  OPENROUTER_API_KEY: "",
  RAZORPAY_KEY_ID: "",
  RAZORPAY_KEY_SECRET: "",
  RAZORPAY_WEBHOOK_SECRET: "",
  RAZORPAY_TEST_MODE_ENABLED: "false",
  VENTUREOS_DEMO_BOOKING_ENABLED: "false",
  VENTUREOS_EXTERNAL_AI_ENABLED: "false",
};

const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", port],
  { cwd: process.cwd(), env: isolatedEnv, stdio: "inherit", windowsHide: true },
);

console.log(`Starting isolated fictional interview demo at http://127.0.0.1:${port}`);
console.log("No Supabase client is used in this mode. API requests and all writes are blocked.");

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.kill(signal));
}
server.on("exit", (code) => process.exit(code ?? 1));
