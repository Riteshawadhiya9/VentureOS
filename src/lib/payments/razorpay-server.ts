import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isCapturedPayment, RAZORPAY_ID } from "./razorpay-signatures";

export const CONSULTATION_PAISE = 4900;
export const DEMO_PRICES_PAISE = { consultation: 4900, featuredStartup: 2900, featuredJob: 1900 } as const;

export function razorpayTestConfig() {
  const key = process.env.RAZORPAY_TEST_KEY_ID;
  const secret = process.env.RAZORPAY_TEST_KEY_SECRET;
  const webhook = process.env.RAZORPAY_TEST_WEBHOOK_SECRET;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL !== "https://pfqiqtftlzzotprljjin.supabase.co" ||
      process.env.RAZORPAY_TEST_MODE_ENABLED !== "true" || !key?.startsWith("rzp_test_") || !secret || !webhook) return null;
  return { key, secret, webhook };
}

export function paymentAdmin(): SupabaseClient {
  return createSupabaseAdminClient() as unknown as SupabaseClient;
}

async function razorpayRequest(path: string, method: "GET" | "POST", body?: object) {
  const config = razorpayTestConfig();
  if (!config) throw new Error("Payments unavailable");
  const response = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method, cache: "no-store", signal: AbortSignal.timeout(10000),
    headers: { Authorization: `Basic ${Buffer.from(`${config.key}:${config.secret}`).toString("base64")}`, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) throw new Error("Payment provider unavailable");
  return await response.json() as Record<string, unknown>;
}

export async function createConsultationOrder(receipt: string) {
  const order = await razorpayRequest("orders", "POST", { amount: CONSULTATION_PAISE, currency: "INR", receipt });
  if (typeof order.id !== "string" || !RAZORPAY_ID.order.test(order.id) || order.amount !== CONSULTATION_PAISE || order.currency !== "INR") throw new Error("Invalid order response");
  return order.id;
}

export async function confirmCapturedOrder(order: string, payment: string, options: { user?: string; event?: string; hash?: string }) {
  if (!RAZORPAY_ID.order.test(order) || !RAZORPAY_ID.payment.test(payment)) throw new Error("Invalid payment");
  const entity = await razorpayRequest(`payments/${payment}`, "GET");
  if (!isCapturedPayment(entity, order, payment, CONSULTATION_PAISE)) throw new Error("Payment not captured");
  const { data, error } = await paymentAdmin().rpc("finish_razorpay_order", {
    p_order: order, p_payment: payment, p_amount: CONSULTATION_PAISE, p_currency: "INR",
    p_user: options.user ?? null, p_event: options.event ?? null, p_hash: options.hash ?? null,
  });
  if (error || !data) throw new Error("Payment reconciliation unavailable");
  return data as { state: string; booking_id: string | null };
}
