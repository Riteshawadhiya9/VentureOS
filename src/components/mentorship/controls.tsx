"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { manageMentorship } from "@/app/mentors/actions";
import { initialResult } from "@/lib/profile/validation";

export function SessionAction({ action, id, label }: { action: string; id: string; label: string }) {
  const [state, submit, pending] = useActionState(manageMentorship, initialResult);
  const router = useRouter();
  useEffect(() => { if (state.ok) router.refresh(); }, [state, router]);
  return <form action={submit}><input type="hidden" name="action" value={action} /><input type="hidden" name="id" value={id} /><button disabled={pending} className="rounded border border-outline bg-primary-container px-4 py-2 text-sm text-on-primary-container disabled:opacity-50">{pending ? "Updating…" : label}</button>{state.message && <p role={state.ok ? "status" : "alert"} className="mt-2 text-sm">{state.message}</p>}</form>;
}

export function AvailabilityForm() {
  const [state, submit, pending] = useActionState(manageMentorship, initialResult);
  const router = useRouter();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "your device timezone";
  useEffect(() => { if (state.ok) router.refresh(); }, [state, router]);
  const field = "mt-2 block w-full rounded border border-outline bg-surface-container-low p-3";
  return <form action={data => {
    for (const key of ["starts_at", "ends_at"]) {
      const value = String(data.get(key) ?? "");
      if (value && Number.isFinite(Date.parse(value))) data.set(key, new Date(value).toISOString());
    }
    submit(data);
  }} className="space-y-4 rounded-xl border border-outline bg-surface-container p-6">
    <h2 className="font-headline text-xl">Publish availability</h2>
    <p className="text-sm text-on-surface-variant">Choose times in {timeZone}. Times are stored as UTC and shown with an explicit UTC label. Sessions may last up to eight hours.</p>
    <input type="hidden" name="action" value="create_slot" />
    <div className="grid gap-4 sm:grid-cols-2"><label>Starts<input name="starts_at" type="datetime-local" required className={field} /></label><label>Ends<input name="ends_at" type="datetime-local" required className={field} /></label></div>
    <button disabled={pending} className="rounded bg-primary px-5 py-3 text-on-primary disabled:opacity-50">{pending ? "Publishing…" : "Publish slot"}</button>
    {state.message && <p role={state.ok ? "status" : "alert"}>{state.message}</p>}
  </form>;
}
