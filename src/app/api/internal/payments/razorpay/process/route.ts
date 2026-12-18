import { createHash, timingSafeEqual } from "node:crypto";
import { confirmCapturedOrder, paymentAdmin, razorpayTestConfig } from "@/lib/payments/razorpay-server";

export const runtime = "nodejs";
function authorized(value: string, secret: string) {
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(value), digest("Bearer " + secret));
}

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_TEST_WORKER_SECRET;
  if (!razorpayTestConfig() || !secret || secret.length < 32 ||
      !authorized(request.headers.get("authorization") || "", secret))
    return new Response(null, { status: 404 });
  const started = Date.now();
  const log = (outcome: string) => console.info(JSON.stringify({
    component: "razorpay_webhook_worker", time: new Date().toISOString(), outcome, duration_ms: Date.now() - started,
  }));
  try {
    const db = paymentAdmin();
    const { data: job, error } = await db.rpc("claim_razorpay_webhook").abortSignal(AbortSignal.timeout(3000));
    if (error) throw new Error("Claim failed");
    if (!job) return Response.json({ outcome: "idle" });
    const finish = async (result: string) => {
      const response = await db.rpc("finish_razorpay_webhook", {
        p_event: job.event, p_token: job.token, p_result: result,
      }).abortSignal(AbortSignal.timeout(3000));
      if (response.error || !response.data) throw new Error("Lease completion failed");
    };
    let result;
    try {
      result = await confirmCapturedOrder(job.order, job.payment, { event: job.event, hash: job.hash });
    } catch {
      await finish("retry");
      log("retry_scheduled");
      return Response.json({ outcome: "retry_scheduled" });
    }
    await finish(result.state === "fulfilled" ? "done" : "review");
    log(result.state === "fulfilled" ? "done" : "review");
    return Response.json({ outcome: result.state === "fulfilled" ? "done" : "review" });
  } catch {
    // An unacknowledged lease expires and is reclaimed by a later worker.
    log("worker_failed");
    return new Response(null, { status: 503 });
  }
}
