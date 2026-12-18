"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { confirmCapturedOrder, createConsultationOrder, paymentAdmin, razorpayTestConfig } from "@/lib/payments/razorpay-server";
import { RAZORPAY_ID, validCheckoutSignature } from "@/lib/payments/razorpay-signatures";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function requester() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  return user?.email_confirmed_at ? user.id : null;
}

export async function startConsultationCheckout(slot: string, note: string) {
  const config = razorpayTestConfig();
  if (!config || !UUID.test(slot) || typeof note !== "string" || note.length > 3000) return { ok: false as const, message: "Test checkout is unavailable or the request is invalid." };
  try {
    const user = await requester();
    if (!user) return { ok: false as const, message: "Sign in with a verified account first." };
    const admin = paymentAdmin();
    const { data, error } = await admin.rpc("begin_razorpay_order", { p_user: user, p_slot: slot, p_note: note });
    if (error || !data) return { ok: false as const, message: "This session is unavailable or the order limit was reached." };
    const order = data as { id: string; state: string; order_id: string | null; amount: number; currency: string; new: boolean };
    if (order.state === "creating" && order.new) {
      const id = await createConsultationOrder(order.id);
      const bound = await admin.rpc("bind_razorpay_order", { p_id: order.id, p_order: id });
      if (bound.error) throw new Error("Order binding failed");
      order.order_id = id;
      order.state = "created";
    }
    if (order.state !== "created" || !order.order_id || !RAZORPAY_ID.order.test(order.order_id)) {
      return { ok: false as const, message: "This order is being reconciled. Please contact support before retrying." };
    }
    return { ok: true as const, key: config.key, orderId: order.order_id, amount: order.amount, currency: order.currency };
  } catch {
    return { ok: false as const, message: "Checkout could not be started. If an order was created, contact support before retrying." };
  }
}

export async function verifyConsultationCheckout(order: string, payment: string, signature: string) {
  const config = razorpayTestConfig();
  if (!config || typeof order !== "string" || typeof payment !== "string" || typeof signature !== "string" ||
      !validCheckoutSignature(order, payment, signature, config.secret)) return { ok: false, message: "Payment verification failed." };
  try {
    const user = await requester();
    if (!user) return { ok: false, message: "Sign in to verify this payment." };
    const { data, error } = await paymentAdmin().from("razorpay_orders").select("id")
      .eq("razorpay_order_id", order).eq("requester_id", user).maybeSingle();
    if (error || !data) return { ok: false, message: "Payment verification failed." };
    const result = await confirmCapturedOrder(order, payment, { user });
    if (result.state !== "fulfilled") return { ok: false, message: "Payment captured but the slot needs review. Contact support for reconciliation." };
    revalidatePath("/bookings");
    return { ok: true, message: "Payment captured and session request submitted." };
  } catch {
    return { ok: false, message: "Payment is not yet confirmed. Check your bookings before retrying; contact support if needed." };
  }
}
