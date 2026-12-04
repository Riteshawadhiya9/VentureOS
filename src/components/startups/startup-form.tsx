"use client";
import { useActionState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { Database } from "@/types/database.types";
import { initialResult, type Result } from "@/lib/profile/validation";

type Startup = Database["public"]["Tables"]["startups"]["Row"];
type Action = (state: Result, form: FormData) => Promise<Result>;
const field = "w-full rounded-md border border-outline bg-surface-container-low px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary";
export function StartupForm({startup,action,statusAction,archiveAction,logoAction,logoUrl}:{startup?:Startup;action:Action;statusAction?:Action;archiveAction?:Action;logoAction?:Action;logoUrl?:string|null}) {
  const [state,submit,pending] = useActionState(action,initialResult);
  const [statusState,changeStatus,statusPending] = useActionState(statusAction ?? action,initialResult);
  const [archiveState,archive,archivePending] = useActionState(archiveAction ?? action,initialResult);
  const [logoState,saveLogo,logoPending] = useActionState(logoAction ?? action,initialResult);
  return <div className="space-y-6">
    <header><Link href="/dashboard/startups" className="text-sm text-on-surface-variant hover:text-on-surface">← My startups</Link><h1 className="mt-4 font-headline text-3xl font-semibold">{startup ? "Edit startup profile" : "Create startup"}</h1><p className="mt-2 text-sm text-on-surface-variant">{startup ? `Status: ${startup.status}. Changes to published profiles are public.` : "Start with a private draft. Publish after the core information is complete."}</p></header>
    <form action={submit} className="space-y-6">
      <section className="rounded-xl border border-outline bg-surface-container p-5 md:p-8"><h2 className="font-headline text-xl">Company information &amp; sector</h2><div className="mt-6 grid gap-5 md:grid-cols-2">
        <label className="space-y-2 text-sm">Startup name <span className="text-error">*</span><input name="name" required maxLength={160} defaultValue={startup?.name} className={field} placeholder="e.g., AetherGrid Energy" /></label>
        <label className="space-y-2 text-sm">Website<input name="website" type="url" maxLength={500} pattern="https://.*" defaultValue={startup?.website ?? ""} className={field} placeholder="https://example.com" /></label>
        <label className="space-y-2 text-sm">Industry<input name="industry" maxLength={100} defaultValue={startup?.industry ?? ""} className={field} placeholder="e.g., CleanTech" /></label>
        <label className="space-y-2 text-sm">Location<input name="location" maxLength={120} defaultValue={startup?.location ?? ""} className={field} placeholder="e.g., Bengaluru, India" /></label>
        <label className="space-y-2 text-sm md:col-span-2">Tagline<input name="tagline" maxLength={160} defaultValue={startup?.tagline ?? ""} className={field} placeholder="A short description of your venture" /></label>
      </div></section>
      <section className="rounded-xl border border-outline bg-surface-container p-5 md:p-8"><h2 className="font-headline text-xl">Your venture</h2><div className="mt-6 grid gap-5 md:grid-cols-2">
        <label className="space-y-2 text-sm">Funding stage<select name="stage" defaultValue={startup?.stage ?? ""} className={field}><option value="">Select a stage</option>{["Idea","Pre-Seed","Seed","Series A","Series B","Growth"].map(v=><option key={v}>{v}</option>)}</select></label>
        <label className="space-y-2 text-sm">Team size<input name="team_size" type="number" min={1} max={100000} defaultValue={startup?.team_size ?? ""} className={field} placeholder="12" /></label>
        <label className="space-y-2 text-sm md:col-span-2">Description<textarea name="description" rows={6} maxLength={5000} defaultValue={startup?.description ?? ""} className={field} placeholder="Describe the problem, solution, and who you serve." /></label>
        <label className="space-y-2 text-sm">Funding goal (optional)<input name="funding_goal" type="number" min={0} max={99999999999999.99} step="0.01" defaultValue={startup?.funding_goal ?? ""} className={field}/></label>
        <label className="space-y-2 text-sm">Currency<select name="currency" defaultValue={startup?.currency ?? "USD"} className={field}>{["USD","INR","SGD","EUR","GBP"].map(v=><option key={v}>{v}</option>)}</select></label>
      </div></section>
      {state.message && <p role={state.ok ? "status":"alert"} className={state.ok ? "text-on-primary-container":"text-error"}>{state.message}</p>}
      <div className="flex flex-wrap gap-3"><button disabled={pending || startup?.status === "archived"} className="rounded bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary disabled:opacity-50">{pending ? "Saving…" : startup ? "Save changes" : "Create draft"}</button><Link href="/dashboard/startups" className="rounded border border-outline px-5 py-2.5 text-sm">Cancel</Link></div>
    </form>
    {startup && <><section className="rounded-xl border border-outline bg-surface-container p-5 md:p-8"><h2 className="font-headline text-xl">Logo</h2><p className="mt-2 text-sm text-on-surface-variant">PNG, JPEG, or WebP, up to 2 MB. Draft logos remain private.</p>{logoUrl && <Image src={logoUrl} alt={`${startup.name} logo`} width={80} height={80} unoptimized className="mt-4 h-20 w-20 rounded-lg border border-outline object-cover" />}<form action={saveLogo} className="mt-5 flex flex-wrap items-end gap-3"><label className="space-y-2 text-sm">Choose image<input name="logo" type="file" accept="image/png,image/jpeg,image/webp" required className="block text-sm" /></label><button disabled={logoPending} className="rounded border border-primary px-5 py-2.5 text-sm disabled:opacity-50">{logoPending ? "Uploading…":"Upload / replace logo"}</button></form>{logoState.message && <p role={logoState.ok ? "status":"alert"} className="mt-3 text-sm">{logoState.message}</p>}</section>
      <section className="rounded-xl border border-outline bg-surface-container p-5 md:p-8"><h2 className="font-headline text-xl">Visibility</h2><p className="mt-2 text-sm text-on-surface-variant">{startup.status === "published" ? "This startup is visible in public discovery." : startup.status === "archived" ? "This startup is archived and private. Restore it as a draft to edit or publish it." : "This startup is private until published."}</p><div className="mt-4 flex flex-wrap gap-3"><form action={changeStatus}><button disabled={statusPending} className="rounded bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary disabled:opacity-50">{statusPending ? "Updating…" : startup.status === "archived" ? "Restore draft" : startup.status === "published" ? "Unpublish startup" : "Publish startup"}</button></form>{startup.status !== "archived" && <form action={archive}><button disabled={archivePending} className="rounded border border-outline px-5 py-2.5 text-sm disabled:opacity-50">{archivePending ? "Archiving…":"Archive startup"}</button></form>}</div>{statusState.message && <p role={statusState.ok ? "status":"alert"} className="mt-3 text-sm">{statusState.message}</p>}{archiveState.message && <p role={archiveState.ok ? "status":"alert"} className="mt-3 text-sm">{archiveState.message}</p>}</section></>}
  </div>;
}
