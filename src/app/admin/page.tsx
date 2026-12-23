import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasAdminAccess } from "@/lib/auth/admin";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { decideAdminCase, signOutAdmin } from "./actions";

type SearchParams = Promise<{ result?: string }>;

const panel = "rounded-xl border border-outline bg-surface-container p-5 md:p-6";
const input = "min-h-10 w-full rounded-md border border-outline bg-surface-container-low px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

function CaseForm({ type, id, decisions }: { type: "verification" | "report"; id: string; decisions: Array<[string, string]> }) {
  return <form action={decideAdminCase} className="mt-4 grid gap-3 border-t border-outline pt-4">
    <input type="hidden" name="case_type" value={type}/><input type="hidden" name="case_id" value={id}/>
    <label className="grid gap-1.5 text-xs text-on-surface-variant">Decision reason <textarea required minLength={3} maxLength={1200} name="reason" className={`${input} min-h-20 resize-y`} placeholder="Record the basis for this decision"/></label>
    <div className="flex flex-wrap gap-2">{decisions.map(([decision,label])=><button key={decision} name="decision" value={decision} className={`rounded-md px-3 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${decision === "approve" || decision === "resolve" ? "bg-primary text-on-primary hover:bg-primary-hover" : "border border-outline bg-surface-container-low text-on-surface hover:border-primary"}`}>{label}</button>)}</div>
  </form>;
}

function Notice({ result }: { result?: string }) {
  if (!result) return null;
  const map: Record<string, [string,string]> = {
    success: ["Decision recorded. The case, audit entry, and user notification were updated together.", "text-on-primary-container"],
    invalid: ["The decision form was invalid. Add a reason and try again.", "text-error"],
    evidence_required: ["Verification approval is paused until private evidence can be reviewed and recorded securely.", "text-accent"],
    stale: ["Another administrator already handled this case. Refresh the queue.", "text-accent"],
    error: ["The decision could not be completed. Refresh and verify the case status.", "text-error"],
  };
  const [message,color] = map[result] ?? map.error;
  return <p role="status" className={`rounded-lg border border-outline bg-surface-container px-4 py-3 text-sm ${color}`}>{message}</p>;
}

export default async function AdminPage({ searchParams }: { searchParams: SearchParams }) {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/sign-in?next=%2Fadmin");
  const { data: profile } = await client.from("profiles").select("role,name").eq("user_id", user.id).maybeSingle();
  if (profile?.role !== "admin") redirect("/startups");
  if (!await hasAdminAccess(client)) redirect("/mfa");

  const [params, profiles, startups, profileCount, startupCount, pending, openReports, audits] = await Promise.all([
    searchParams,
    client.from("profiles").select("user_id,name,role").order("name").order("user_id").limit(8),
    client.from("startups").select("id,name,status").order("created_at", { ascending: false }).limit(8),
    client.from("profiles").select("user_id", { count: "exact", head: true }),
    client.from("startups").select("id", { count: "exact", head: true }).eq("status", "published"),
    client.from("verification_requests").select("id,requester_id,target_type,target_id,evidence_path,created_at").eq("status", "pending").order("created_at").limit(50),
    client.from("reports").select("id,reporter_id,target_type,target_id,reason,created_at").eq("status", "open").order("created_at").limit(50),
    client.from("audit_logs").select("id,actor_id,action,target_type,target_id,metadata,created_at").order("created_at", { ascending: false }).limit(30),
  ]);
  const failed = [profiles, startups, profileCount, startupCount, pending, openReports, audits].some(item => item.error);
  const verifications = pending.data ?? [];
  const reports = openReports.data ?? [];
  const profileIds = [...new Set([...verifications.filter(row => row.target_type !== "startup").map(row => row.target_id), ...reports.map(row => row.reporter_id)])];
  const startupIds = [...new Set([...verifications.filter(row => row.target_type === "startup").map(row => row.target_id), ...reports.filter(row => row.target_type === "startup").map(row => row.target_id)])];
  const [targetProfiles, targetStartups] = await Promise.all([
    profileIds.length ? client.from("profiles").select("user_id,name,role").in("user_id", profileIds) : Promise.resolve({data:[],error:null}),
    startupIds.length ? client.from("startups").select("id,name,status").in("id", startupIds) : Promise.resolve({data:[],error:null}),
  ]);
  const names = new Map((targetProfiles.data ?? []).map(row => [row.user_id, row.name || row.role]));
  const startupNames = new Map((targetStartups.data ?? []).map(row => [row.id, row.name]));
  const reportTargets = new Map<string,string>();
  for (const type of ["job", "post", "comment"] as const) {
    const ids = reports.filter(row => row.target_type === type).map(row => row.target_id);
    if (!ids.length) continue;
    const result = type === "job" ? await client.from("jobs").select("id,title").in("id", ids) : type === "post" ? await client.from("posts").select("id,body").in("id", ids) : await client.from("comments").select("id,body").in("id", ids);
    if (result.data) for (const row of result.data) reportTargets.set(`${type}:${row.id}`, "title" in row ? row.title : row.body.slice(0, 220));
  }

  const resultLabel = params.result;
  const initials = (profile.name || user.email || "Admin").slice(0, 2).toUpperCase();
  const metric = (label: string, value: string | number, detail: string) => <article className={`${panel} flex min-h-32 flex-col justify-between gap-4`}><div className="flex items-center justify-between text-sm text-on-surface-variant"><span>{label}</span><span aria-hidden="true" className="text-accent">●</span></div><div className="flex items-end justify-between gap-2"><strong className="font-headline text-3xl tabular-nums text-on-surface">{value}</strong><span className="text-right text-xs text-on-surface-variant">{detail}</span></div></article>;

  return <div className="min-h-screen bg-surface text-on-surface lg:flex">
    <aside className="hidden min-h-screen w-64 shrink-0 flex-col justify-between border-r border-outline bg-surface-container-low p-4 lg:flex">
      <div><Link href="/" className="flex items-center gap-3 px-2 py-2"><span className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/50 bg-primary-container text-accent">◆</span><span className="font-headline text-xl font-semibold">VentureOS</span></Link><nav aria-label="Admin console" className="mt-8 grid gap-1 text-sm">{[["#overview","Platform Overview"],["#verifications","Verifications"],["#moderation","Moderation"],["#audit","Audit Logs"]].map(([href,label])=><a key={href} href={href} className="rounded-md px-3 py-2.5 text-on-surface-variant hover:bg-surface-container hover:text-on-surface">{label}</a>)}</nav></div>
      <div className="flex items-center gap-3 rounded-lg border border-outline bg-surface-container p-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-container text-sm font-semibold text-on-accent-container">{initials}</span><div className="min-w-0"><p className="truncate text-sm font-medium">{profile.name || "Platform Admin"}</p><p className="text-xs text-on-surface-variant">Trust &amp; Safety</p></div></div>
    </aside>
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-outline bg-surface/95 px-4 py-3 backdrop-blur md:px-6 lg:px-8">
        <div><p className="text-xs text-on-surface-variant">VentureOS / Admin</p><h1 className="font-headline text-xl font-semibold md:text-2xl">Platform Administration</h1></div>
        <div className="flex flex-wrap items-center gap-3"><NotificationBell /><Link href="/admin/copilot-usage" className="rounded-md border border-outline px-3 py-2 text-sm hover:border-primary focus-visible:ring-2 focus-visible:ring-primary">Copilot usage</Link><Link href="/admin/funding" className="rounded-md border border-outline px-3 py-2 text-sm hover:border-primary focus-visible:ring-2 focus-visible:ring-primary">Manage funding</Link><span className="hidden rounded-full border border-outline bg-surface-container px-3 py-1 text-xs text-on-primary-container sm:inline">Admin access verified</span><form action={signOutAdmin}><button className="rounded-md border border-outline px-3 py-2 text-sm hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Sign out</button></form></div>
      </header>
      <nav aria-label="Admin sections" className="flex gap-2 overflow-x-auto border-b border-outline px-4 py-2 lg:hidden">{[["#overview","Overview"],["#verifications","Verifications"],["#moderation","Moderation"],["#audit","Audit logs"]].map(([href,label])=><a key={href} href={href} className="shrink-0 rounded-md px-3 py-2 text-sm text-on-surface-variant hover:bg-surface-container">{label}</a>)}</nav>
      <main className="mx-auto grid min-w-0 max-w-[1440px] grid-cols-1 gap-6 p-4 md:p-6 lg:p-8">
        <Notice result={resultLabel}/>
        {failed && <p role="alert" className="rounded-lg border border-error/40 bg-surface-container p-4 text-sm text-error">Some admin data could not be loaded. Counts and queues may be incomplete; refresh or contact an administrator.</p>}
        <section id="overview" className="scroll-mt-24"><div className="mb-4"><h2 className="font-headline text-xl font-semibold">Platform overview</h2><p className="mt-1 text-sm text-on-surface-variant">Live operational records. No sample metrics are shown.</p></div><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{metric("Registered users", profileCount.error ? "—" : profileCount.count ?? 0, "Across all platform roles")}{metric("Active startups", startupCount.error ? "—" : startupCount.count ?? 0, "Published listings")}{metric("Pending verifications", pending.error ? "—" : verifications.length, "Queue limit 50")}{metric("Open reports", openReports.error ? "—" : reports.length, "Queue limit 50")}</div>
          <div className="mt-4 grid gap-4 xl:grid-cols-2"><section className={panel}><h3 className="font-semibold">User profiles</h3>{profiles.error ? <p className="mt-3 text-sm text-error">User records are unavailable.</p> : profiles.data?.length ? <ul className="mt-3 divide-y divide-outline">{profiles.data.map(row=><li key={row.user_id} className="flex justify-between gap-3 py-3 text-sm"><span>{row.name || "Unnamed profile"}</span><span className="text-on-surface-variant">{row.role}</span></li>)}</ul> : <p className="mt-3 text-sm text-on-surface-variant">No user records found.</p>}</section><section className={panel}><h3 className="font-semibold">Recent startups</h3>{startups.error ? <p className="mt-3 text-sm text-error">Startup records are unavailable.</p> : startups.data?.length ? <ul className="mt-3 divide-y divide-outline">{startups.data.map(row=><li key={row.id} className="flex justify-between gap-3 py-3 text-sm"><span className="truncate">{row.name}</span><span className="text-on-surface-variant">{row.status}</span></li>)}</ul> : <p className="mt-3 text-sm text-on-surface-variant">No startups found.</p>}</section></div>
        </section>
        <section id="verifications" className="scroll-mt-24"><div className="mb-4 flex flex-wrap items-end justify-between gap-2"><div><h2 className="font-headline text-xl font-semibold">Verification queue</h2><p className="mt-1 text-sm text-on-surface-variant">Review requests and private evidence before any approval. Verification approval is paused until a secure evidence viewer and auditable review workflow are available.</p></div><span className="font-mono text-sm text-accent">{pending.error ? "Unavailable" : `${verifications.length} pending`}</span></div>
          <div className="grid gap-4">{pending.error ? <p role="alert" className={`${panel} text-sm text-error`}>Verification requests could not be loaded.</p> : verifications.length === 0 ? <p className={`${panel} text-sm text-on-surface-variant`}>The verification queue is clear.</p> : verifications.map(item=><article key={item.id} className={panel}><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs uppercase tracking-wide text-accent">{item.target_type} verification</p><h3 className="mt-1 font-semibold">{item.target_type === "startup" ? startupNames.get(item.target_id) ?? "Startup record" : names.get(item.target_id) ?? "Profile record"}</h3><p className="mt-1 text-xs text-on-surface-variant">Submitted {new Date(item.created_at).toLocaleString()}</p></div><span className="rounded-full border border-outline px-2.5 py-1 text-xs text-accent">Pending</span></div>{item.evidence_path && <p className="mt-3 rounded-md bg-surface-container-low p-3 text-xs text-on-surface-variant">Private evidence is attached, but cannot be reviewed in this queue. Approval remains blocked.</p>}<CaseForm type="verification" id={item.id} decisions={[["reject","Reject"]]}/></article>)}</div>
        </section>
        <section id="moderation" className="scroll-mt-24"><div className="mb-4"><h2 className="font-headline text-xl font-semibold">Report moderation</h2><p className="mt-1 text-sm text-on-surface-variant">Resolve with a content action, or dismiss with a reason. Resolution hides supported active content.</p></div>
          <div className="grid gap-4">{openReports.error ? <p role="alert" className={`${panel} text-sm text-error`}>Reports could not be loaded.</p> : reports.length === 0 ? <p className={`${panel} text-sm text-on-surface-variant`}>No open reports.</p> : reports.map(item=><article key={item.id} className={panel}><div className="flex flex-wrap justify-between gap-3"><div><p className="text-xs uppercase tracking-wide text-accent">{item.target_type} report</p><h3 className="mt-1 font-semibold">{item.target_type === "startup" ? startupNames.get(item.target_id) ?? "Startup" : reportTargets.get(`${item.target_type}:${item.target_id}`) ?? "Reported content"}</h3><p className="mt-1 text-xs text-on-surface-variant">Reported by {names.get(item.reporter_id) ?? "User"} · {new Date(item.created_at).toLocaleString()}</p></div><span className="rounded-full border border-error/40 px-2.5 py-1 text-xs text-error">Open</span></div><p className="mt-4 whitespace-pre-wrap rounded-md bg-surface-container-low p-3 text-sm text-on-surface-variant">{item.reason}</p>{item.target_type === "post" && <Link href={`/community/${item.target_id}`} className="text-sm text-on-primary-container underline">Open reported discussion</Link>}{item.target_type === "comment" && <p className="text-xs text-on-surface-variant">Comment text is shown above for moderation.</p>}<CaseForm type="report" id={item.id} decisions={[["resolve","Resolve and hide"],["dismiss","Dismiss report"]]}/></article>)}</div>
        </section>
        <section id="audit" className="scroll-mt-24"><div className="mb-4"><h2 className="font-headline text-xl font-semibold">Audit log</h2><p className="mt-1 text-sm text-on-surface-variant">Append-only history of privileged decisions (most recent 30).</p></div><div className={`${panel} overflow-x-auto`}>{audits.error ? <p role="alert" className="text-sm text-error">Audit records could not be loaded.</p> : audits.data?.length ? <table className="w-full min-w-[620px] text-left text-sm"><thead><tr className="border-b border-outline text-xs text-on-surface-variant"><th className="pb-3 pr-4">When</th><th className="pb-3 pr-4">Action</th><th className="pb-3 pr-4">Target</th><th className="pb-3">Decision reason</th></tr></thead><tbody className="divide-y divide-outline">{audits.data.map(row=>{const metadata=row.metadata as {reason?:unknown};return <tr key={row.id}><td className="py-3 pr-4 text-on-surface-variant">{new Date(row.created_at).toLocaleString()}</td><td className="py-3 pr-4">{row.action.replaceAll("_"," ")}</td><td className="py-3 pr-4">{row.target_type} · {row.target_id?.slice(0,8) ?? "—"}</td><td className="max-w-sm py-3 text-on-surface-variant">{typeof metadata.reason === "string" ? metadata.reason : "—"}</td></tr>})}</tbody></table> : <p className="text-sm text-on-surface-variant">No moderation decisions have been recorded.</p>}</div></section>
        <footer className="border-t border-outline py-4 text-xs text-on-surface-variant">Admin decisions are rechecked in PostgreSQL and recorded atomically with their audit entry and notification.</footer>
      </main>
    </div>
  </div>;
}
