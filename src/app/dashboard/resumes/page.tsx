import Link from "next/link";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ResumeControls } from "@/components/jobs/job-controls";
import { talentContext } from "@/lib/jobs/server";

export const dynamic = "force-dynamic";
export default async function MyResumes() {
  const { client, user, profile, avatarUrl } = await talentContext();
  const { data, error } = await client.from("documents").select("id,status,size_bytes,created_at").eq("owner_id", user.id).eq("kind", "resume").order("created_at", { ascending: false });
  return <DashboardShell role="talent" name={profile.name} avatarUrl={avatarUrl}><div className="space-y-6"><header><Link href="/dashboard/talent" className="text-sm text-on-surface-variant">← Talent dashboard</Link><h1 className="mt-4 font-headline text-3xl font-semibold">My resumes</h1><p className="mt-2 text-sm text-on-surface-variant">Store private PDF resumes and choose one when applying.</p></header>{error ? <p role="alert" className="rounded border border-outline bg-surface-container p-5 text-error">Resumes could not be loaded. Refresh to retry.</p> : <ResumeControls resumes={data ?? []} />}</div></DashboardShell>;
}
