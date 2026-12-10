import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ApplicationDecision } from "@/components/jobs/job-controls";
import { founderContext } from "@/lib/startups/server";

export const dynamic = "force-dynamic";
export default async function ManageApplications({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { client, user, profile, avatarUrl } = await founderContext();
  const { data: job, error: jobError } = await client.from("jobs").select("id,title,startups!inner(owner_id,name)").eq("id", id).eq("startups.owner_id", user.id).maybeSingle();
  if (jobError) throw new Error("Job could not be loaded.");
  if (!job) notFound();
  const { data: applications, error } = await client.from("applications").select("id,status,cover_note,created_at,talent_id,resume_document_id,profiles!applications_talent_id_fkey(name,bio,location)").eq("job_id", id).order("created_at", { ascending: false });
  return <DashboardShell role="founder" name={profile.name} avatarUrl={avatarUrl}><div className="space-y-6"><header><Link href="/dashboard/jobs" className="text-sm text-on-surface-variant hover:text-on-surface">← My job listings</Link><h1 className="mt-4 font-headline text-3xl font-semibold">Manage Applications</h1><p className="mt-2 text-sm text-on-surface-variant">{job.title} · {job.startups.name}</p></header>{error ? <p role="alert" className="rounded border border-outline bg-surface-container p-5 text-error">Applications could not be loaded. Refresh to retry.</p> : !applications?.length ? <p className="rounded border border-outline bg-surface-container p-8 text-on-surface-variant">No applications yet. Applicants will appear here after they submit.</p> : <div className="space-y-4">{applications.map(item => <article key={item.id} className="grid gap-5 rounded-xl border border-outline bg-surface-container p-5 md:grid-cols-[1fr_auto] md:p-7"><div><div className="flex flex-wrap items-center gap-3"><h2 className="font-headline text-xl">{item.profiles?.name || "Applicant"}</h2><span className="rounded-full border border-outline px-3 py-1 text-xs capitalize">{item.status}</span></div><p className="mt-1 text-sm text-on-surface-variant">Applied {new Date(item.created_at).toLocaleDateString("en-GB", { timeZone: "UTC" })}{item.profiles?.location ? ` · ${item.profiles.location}` : ""}</p>{item.profiles?.bio && <p className="mt-3 text-sm text-on-surface-variant">{item.profiles.bio}</p>}{item.cover_note && <div className="mt-4 rounded border border-outline bg-surface-container-low p-4"><h3 className="text-sm font-semibold">Cover note</h3><p className="mt-2 whitespace-pre-wrap text-sm text-on-surface-variant">{item.cover_note}</p></div>}{item.resume_document_id && <a href={`/api/resumes/${item.resume_document_id}/open`} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-sm text-on-primary-container underline">View private resume (60-second link)</a>}</div><ApplicationDecision jobId={id} applicationId={item.id} status={item.status} /></article>)}</div>}</div></DashboardShell>;
}
