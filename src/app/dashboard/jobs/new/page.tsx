import Link from "next/link";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { JobForm } from "@/components/jobs/job-controls";
import { founderContext } from "@/lib/startups/server";

export const dynamic = "force-dynamic";
export default async function NewJob() {
  const { client, user, profile, avatarUrl } = await founderContext();
  const { data: startups, error } = await client.from("startups").select("id,name,status").eq("owner_id", user.id).in("status", ["draft", "published"]).order("name");
  return <DashboardShell role="founder" name={profile.name} avatarUrl={avatarUrl}>{error ? <p role="alert" className="rounded border border-outline bg-surface-container p-5 text-error">Startups could not be loaded. Refresh to retry.</p> : !startups?.length ? <div className="rounded border border-outline bg-surface-container p-6"><p>Create a startup before adding a job listing.</p><Link href="/dashboard/startups/new" className="mt-3 inline-block text-on-primary-container underline">Create startup</Link></div> : <JobForm startups={startups} />}</DashboardShell>;
}
