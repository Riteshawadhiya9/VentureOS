import { createHmac, timingSafeEqual } from "node:crypto";

export const RAZORPAY_ID = { order: /^order_[A-Za-z0-9]+$/, payment: /^pay_[A-Za-z0-9]+$/ };

export function validHmac(body: string | Buffer, signature: string, secret: string): boolean {
  if (!secret || !/^[a-fA-F0-9]{64}$/.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}

export function validCheckoutSignature(order: string, payment: string, signature: string, secret: string) {
  return RAZORPAY_ID.order.test(order) && RAZORPAY_ID.payment.test(payment) &&
    validHmac(`${order}|${payment}`, signature, secret);
}

export function isCapturedPayment(value: unknown, order: string, payment: string, amount: number): boolean {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return p.id === payment && p.order_id === order && p.amount === amount &&
    p.currency === "INR" && p.status === "captured" && p.captured === true;
}
