"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { startConsultationCheckout, verifyConsultationCheckout } from "@/app/mentors/payment-actions";

type CheckoutResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type CheckoutInstance = { open(): void; on(event: string, callback: () => void): void };
type CheckoutWindow = Window & { Razorpay?: new (options: object) => CheckoutInstance };
let checkoutScript: Promise<void> | undefined;

function loadCheckout() {
  if ((window as CheckoutWindow).Razorpay) return Promise.resolve();
  if (!checkoutScript) checkoutScript = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => { script.remove(); checkoutScript = undefined; reject(new Error("Checkout unavailable")); };
    document.head.appendChild(script);
  });
  return checkoutScript;
}

export function ConsultationCheckout({ slot, enabled }: { slot: string; enabled: boolean }) {
  const router = useRouter();
  const lock = useRef(false);
  const overlayOpen = useRef(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  function clearOverlay() {
    if (overlayOpen.current) {
      delete document.body.dataset.consultationCheckout;
      overlayOpen.current = false;
    }
  }
  useEffect(() => () => {
    if (overlayOpen.current) delete document.body.dataset.consultationCheckout;
  }, []);
  function release() { clearOverlay(); lock.current = false; setBusy(false); }

  async function checkout() {
    if (lock.current || !enabled) return;
    lock.current = true; setBusy(true); setMessage(""); setSuccess(false);
    try {
      await loadCheckout();
      const Razorpay = (window as CheckoutWindow).Razorpay;
      if (!Razorpay) throw new Error("Checkout unavailable");
      const order = await startConsultationCheckout(slot, note);
      if (!order.ok) { setMessage(order.message); release(); return; }
      const instance = new Razorpay({
        key: order.key, order_id: order.orderId, amount: order.amount, currency: order.currency,
        name: "VentureOS", description: "Mentor consultation · Test mode",
        handler: async (result: CheckoutResult) => {
          try {
            const verified = await verifyConsultationCheckout(result.razorpay_order_id, result.razorpay_payment_id, result.razorpay_signature);
            setSuccess(verified.ok); setMessage(verified.message);
            if (verified.ok) router.push("/bookings");
          } catch { setMessage("Payment verification is pending. Check your bookings before retrying."); }
          finally { release(); }
        },
        modal: { ondismiss: () => { setMessage("Checkout closed. Check your bookings before retrying."); release(); } },
      });
      instance.on("payment.failed", () => { setMessage("Payment was unsuccessful. Retry in checkout or close it."); });
      overlayOpen.current = true;
      document.body.dataset.consultationCheckout = "open";
      instance.open();
    } catch { setMessage("Test checkout is unavailable. Check your bookings before retrying."); release(); }
  }

  return <div className="space-y-3">
    <label className="block text-sm">Session note (optional)<textarea value={note} onChange={e => setNote(e.target.value)} maxLength={3000} disabled={busy} className="mt-1 block w-full rounded border border-outline bg-surface-container-low p-2" /></label>
    <button type="button" onClick={checkout} disabled={busy || !enabled} className="rounded bg-primary px-4 py-2 font-semibold text-on-primary disabled:opacity-50">{busy ? "Processing…" : "Pay ₹49 and request"}</button>
    {!enabled && <p className="text-sm text-on-surface-variant">Test checkout is not configured.</p>}
    {message && <p role={success ? "status" : "alert"} className="text-sm">{message}</p>}
  </div>;
}
