"use client";
import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { manageDemoBooking } from "@/app/mentors/demo-actions";
import { initialResult } from "@/lib/profile/validation";

export function DemoControl({ id, action, label }: { id: string; action: string; label: string }) {
  const [state, submit, pending] = useActionState(manageDemoBooking, initialResult);
  const router = useRouter();
  useEffect(() => { if (state.ok) router.refresh(); }, [state, router]);
  return <form action={submit}>
    <input type="hidden" name="id" value={id}/><input type="hidden" name="action" value={action}/>
    <button disabled={pending} className="rounded border border-outline bg-primary-container px-4 py-2 text-sm text-on-primary-container disabled:opacity-50">{pending ? "Updating…" : label}</button>
    {state.message && <p role={state.ok ? "status" : "alert"}>{state.message}</p>}
  </form>;
}
