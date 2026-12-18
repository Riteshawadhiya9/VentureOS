import { createHash } from "node:crypto";
import { paymentAdmin, razorpayTestConfig } from "@/lib/payments/razorpay-server";
import { RAZORPAY_ID, validHmac } from "@/lib/payments/razorpay-signatures";

export const runtime = "nodejs";
const MAX_BYTES = 65536;

async function readBody(request: Request): Promise<Buffer | null> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Buffer[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) { await reader.cancel(); return null; }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

export async function POST(request: Request) {
  const started = Date.now();
  const respond = (status: number, outcome: string) => {
    console.info(JSON.stringify({ component: "razorpay_webhook", time: new Date().toISOString(),
      outcome, status, duration_ms: Date.now() - started }));
    return new Response(null, { status });
  };
  const config = razorpayTestConfig();
  if (!config) return respond(503, "disabled");
  const signature = request.headers.get("x-razorpay-signature") || "";
  const eventId = request.headers.get("x-razorpay-event-id") || "";
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(eventId) || Number(request.headers.get("content-length")) > MAX_BYTES)
    return respond(400, "invalid_headers");
  try {
    const raw = await readBody(request);
    if (!raw || !validHmac(raw, signature, config.webhook)) return respond(400, "invalid_signature_or_body");
    let event;
    try { event = JSON.parse(raw.toString("utf8")); } catch { return respond(400, "invalid_json"); }
    if (!event || typeof event.event !== "string" || !/^[a-z0-9._-]{1,100}$/.test(event.event))
      return respond(400, "invalid_event");
    const payment = event.event === "payment.captured" ? event.payload?.payment?.entity : null;
    if (event.event === "payment.captured" && (typeof payment?.id !== "string" || typeof payment?.order_id !== "string"
        || !RAZORPAY_ID.payment.test(payment.id) || !RAZORPAY_ID.order.test(payment.order_id)))
      return respond(400, "invalid_payment");
    const { error } = await paymentAdmin().rpc("enqueue_razorpay_webhook", {
      p_event: eventId, p_hash: createHash("sha256").update(raw).digest("hex"),
      p_type: event.event, p_order: payment?.order_id ?? null, p_payment: payment?.id ?? null,
    }).abortSignal(AbortSignal.timeout(3000));
    if (error) return respond(503, "persist_failed");
    return respond(200, "persisted");
  } catch {
    return respond(503, "receipt_failed");
  }
}