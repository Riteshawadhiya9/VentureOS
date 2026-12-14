"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { manageFundingOpportunity, type FundingResult } from "@/app/funding/actions";

type Opportunity = { id: string; title: string; source_url: string; eligibility: string | null; source_version: string | null; deadline: string | null; status: string };
const initial: FundingResult = { ok: false, message: "" };
const input = "min-h-10 w-full rounded border border-outline bg-surface-container-low px-3 py-2 text-sm text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

export function FundingAdminForm({ opportunity }: { opportunity?: Opportunity }) {
  const router = useRouter();
  const [result, action, pending] = useActionState(manageFundingOpportunity, initial);
  useEffect(() => { if (result.ok) router.refresh(); }, [result, router]);
  return <form action={action} className="grid gap-4">
    <input type="hidden" name="operation" value={opportunity ? "update" : "create"}/>
    {opportunity && <input type="hidden" name="id" value={opportunity.id}/>}
    <label className="grid gap-1.5 text-sm">Program title<input name="title" required minLength={3} maxLength={160} defaultValue={opportunity?.title} className={input}/></label>
    <label className="grid gap-1.5 text-sm">Official HTTPS source URL<input name="source_url" type="url" required maxLength={2048} placeholder="https://program.example.org/apply" defaultValue={opportunity?.source_url} className={input}/></label>
    <label className="grid gap-1.5 text-sm">Eligibility and program summary<textarea name="eligibility" required minLength={10} maxLength={5000} rows={4} defaultValue={opportunity?.eligibility ?? ""} className={input}/></label>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="grid gap-1.5 text-sm">Deadline date (UTC, optional)<input name="deadline" type="date" defaultValue={opportunity?.deadline?.slice(0, 10) ?? ""} className={input}/></label>
      <label className="grid gap-1.5 text-sm">Official source / version reference<input name="source_version" required minLength={3} maxLength={240} placeholder="Official page checked 2026-12-13" defaultValue={opportunity?.source_version ?? ""} className={input}/></label>
    </div>
    <p className="text-xs text-on-surface-variant">Verify the source and terms on the official site before publishing. VentureOS never submits applications.</p>
    <div className="flex items-center gap-3"><button disabled={pending} className="rounded bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60">{pending ? "Saving…" : opportunity ? "Save changes" : "Create draft"}</button>{result.message && <p role="status" className={`text-sm ${result.ok ? "text-on-primary-container" : "text-error"}`}>{result.message}</p>}</div>
  </form>;
}

export function FundingAdminStatus({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [result, action, pending] = useActionState(manageFundingOpportunity, initial);
  useEffect(() => { if (result.ok) router.refresh(); }, [result, router]);
  const operation = status === "published" ? "archive" : "publish";
  return <form action={action} className="flex flex-wrap items-center gap-3"><input type="hidden" name="id" value={id}/><input type="hidden" name="operation" value={operation}/><button disabled={pending} className="rounded border border-outline px-3 py-2 text-sm hover:border-primary focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60">{pending ? "Updating…" : operation === "publish" ? "Publish" : "Archive"}</button>{result.message && <p role="status" className={`text-sm ${result.ok ? "text-on-primary-container" : "text-error"}`}>{result.message}</p>}</form>;
}
