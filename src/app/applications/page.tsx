import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function ApplicationsPage() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/sign-in?next=%2Fapplications");
  const { data: profile } = await client.from("profiles").select("role,onboarding_status").eq("user_id", user.id).maybeSingle();
  if (!profile || profile.onboarding_status !== "complete") redirect("/auth/continue");
  if (profile.role !== "talent") redirect(profile.role === "admin" ? "/admin" : `/dashboard/${profile.role}`);
  const { data, error } = await client.from("applications").select("id,job_id,status,created_at,jobs(title)")
    .eq("talent_id", user.id).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(100);
  return <main className="min-h-screen bg-surface px-4 py-8 text-on-surface md:px-8"><div className="mx-auto max-w-3xl space-y-5">
    <Link href="/dashboard/talent" className="text-sm text-on-surface-variant underline">← Dashboard</Link>
    <h1 className="font-headline text-3xl font-semibold">My applications</h1>
    {error ? <p role="alert" className="text-error">Applications could not be loaded. Refresh to retry.</p> : !data?.length ? <p className="text-on-surface-variant">No applications submitted yet. <Link href="/jobs" className="underline">Browse jobs</Link></p> : <ul className="divide-y divide-outline rounded-lg border border-outline bg-surface-container">{data.map(row => <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-5"><Link href={`/jobs/${row.job_id}`} className="font-medium text-on-primary-container underline">{row.jobs?.title ?? "Job no longer available"}</Link><span className="text-sm capitalize text-on-surface-variant">{row.status} · {new Date(row.created_at).toLocaleDateString("en-GB", { timeZone: "UTC" })}</span></li>)}</ul>}
    {data?.length === 100 && <p className="text-sm text-on-surface-variant">Showing the 100 most recent applications.</p>}
  </div></main>;
}
