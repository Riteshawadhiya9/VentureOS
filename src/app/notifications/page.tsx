import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function NotificationsPage() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/sign-in?next=%2Fnotifications");
  const [{ data: profile }, { data, error }] = await Promise.all([
    client.from("profiles").select("role,name").eq("user_id", user.id).maybeSingle(),
    client.from("notifications").select("id,kind,entity_id,payload,created_at,read_at").order("created_at", { ascending: false }).limit(40),
  ]);
  const role = profile?.role && ["founder","investor","mentor","talent"].includes(profile.role) ? profile.role : "talent";
  const dashboard = profile?.role === "admin" ? "/admin" : `/dashboard/${role}`;
  return <main className="min-h-screen bg-surface px-4 py-8 text-on-surface md:px-8">
    <div className="mx-auto max-w-3xl">
      <Link href={dashboard} className="text-sm text-on-surface-variant underline">← Dashboard</Link>
      <header className="mt-6"><p className="text-xs uppercase tracking-wider text-accent">Your account</p><h1 className="mt-2 font-headline text-3xl font-semibold">Notifications</h1><p className="mt-2 text-sm text-on-surface-variant">Private updates for {profile?.name || "your account"}.</p></header>
      {error ? <p role="alert" className="mt-6 rounded-lg border border-error/40 bg-surface-container p-5 text-sm text-error">Notifications could not be loaded. Refresh to try again.</p> : !data?.length ? <p className="mt-6 rounded-lg border border-outline bg-surface-container p-6 text-sm text-on-surface-variant">You’re all caught up. There are no notifications yet.</p> : <ul className="mt-6 divide-y divide-outline overflow-hidden rounded-xl border border-outline bg-surface-container">{data.map(item=>{
        const payload=item.payload as {case_type?:unknown;decision?:unknown;reason?:unknown};
        const adminCase=item.kind === "admin_case_update";
        const decision=typeof payload.decision === "string" ? payload.decision : "updated";
        const title=adminCase ? `Admin ${decision} ${payload.case_type === "verification" ? "your verification request" : "a report you submitted"}` : item.kind.replaceAll("_"," ");
        return <li key={item.id} className="p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold capitalize">{title}</h2><time className="text-xs text-on-surface-variant" dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time></div>{adminCase && typeof payload.reason === "string" && <p className="mt-2 whitespace-pre-wrap text-sm text-on-surface-variant">{payload.reason}</p>}{!item.read_at && <span className="mt-3 inline-flex rounded-full border border-primary/40 bg-primary-container px-2.5 py-1 text-xs text-on-primary-container">New</span>}</li>;
      })}</ul>}
    </div>
  </main>;
}
