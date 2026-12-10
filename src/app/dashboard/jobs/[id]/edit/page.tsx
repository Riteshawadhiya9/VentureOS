import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { JobForm } from "@/components/jobs/job-controls";
import { founderContext } from "@/lib/startups/server";

export const dynamic = "force-dynamic";
export default async function EditJob({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { client, user, profile, avatarUrl } = await founderContext();
  const { data: job, error } = await client.from("jobs").select("*,startups!inner(owner_id)").eq("id", id).eq("startups.owner_id", user.id).maybeSingle();
  if (error) throw new Error("Job details could not be loaded.");
  if (!job) notFound();
  return <DashboardShell role="founder" name={profile.name} avatarUrl={avatarUrl}><JobForm job={job} startups={[]} /></DashboardShell>;
}
