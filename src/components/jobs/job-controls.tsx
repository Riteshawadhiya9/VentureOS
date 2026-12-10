"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createJob, updateJob, setJobStatus, applyToJob, updateApplication, uploadResume, removeResume } from "@/app/dashboard/jobs/actions";
import { initialResult, type Result } from "@/lib/profile/validation";
import type { Database } from "@/types/database.types";

type Job = Database["public"]["Tables"]["jobs"]["Row"];
type Startup = { id: string; name: string; status: string };
const field = "w-full rounded-md border border-outline bg-surface-container-low px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary";
function Feedback({ state }: { state: Result }) { return state.message && <p role={state.ok ? "status" : "alert"} className={`mt-3 text-sm ${state.ok ? "text-on-primary-container" : "text-error"}`}>{state.message}</p>; }

export function JobForm({ job, startups }: { job?: Job; startups: Startup[] }) {
  const [state, submit, pending] = useActionState(job ? updateJob.bind(null, job.id) : createJob, initialResult);
  const [published, publish, publishing] = useActionState(job ? setJobStatus.bind(null, job.id, "published") : createJob, initialResult);
  const [closed, close, closing] = useActionState(job ? setJobStatus.bind(null, job.id, "closed") : createJob, initialResult);
  const router = useRouter();
  useEffect(() => { if (published.ok || closed.ok) router.refresh(); }, [published, closed, router]);
  const compensation = job?.compensation && typeof job.compensation === "object" && !Array.isArray(job.compensation) && "summary" in job.compensation ? String(job.compensation.summary ?? "") : "";
  return <div className="space-y-6"><header><Link href="/dashboard/jobs" className="text-sm text-on-surface-variant hover:text-on-surface">← My job listings</Link><h1 className="mt-4 font-headline text-3xl font-semibold">{job ? "Edit job listing" : "Create Job Listing"}</h1><p className="mt-2 text-sm text-on-surface-variant">{job ? `Status: ${job.status}. Published roles are visible while their startup is public.` : "Start as a private draft, then publish for Talent."}</p></header>
    <form action={submit} className="space-y-5 rounded-xl border border-outline bg-surface-container p-5 md:p-8"><h2 className="font-headline text-xl">Role Details</h2>
      <div className="grid gap-5 md:grid-cols-2">
        {!job && <label className="space-y-2 text-sm md:col-span-2">Startup<select name="startup_id" required className={field}><option value="">Choose an owned startup</option>{startups.map(s => <option key={s.id} value={s.id}>{s.name} · {s.status}</option>)}</select></label>}
        <label className="space-y-2 text-sm md:col-span-2">Role title<input name="title" required minLength={3} maxLength={160} defaultValue={job?.title} className={field} placeholder="e.g., Product Engineering Intern" /></label>
        <label className="space-y-2 text-sm">Employment type<select name="employment_type" required defaultValue={job?.employment_type ?? ""} className={field}><option value="">Choose type</option><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="internship">Internship</option><option value="contract">Contract</option></select></label>
        <label className="space-y-2 text-sm">Location<input name="location" maxLength={120} defaultValue={job?.location ?? ""} className={field} placeholder="e.g., Remote or Bengaluru" /></label>
        <label className="space-y-2 text-sm md:col-span-2">Required skills (comma separated)<input name="skills" maxLength={1500} defaultValue={job?.skills.join(", ")} className={field} placeholder="TypeScript, React, Product design" /></label>
        <label className="space-y-2 text-sm md:col-span-2">Compensation summary (optional)<input name="compensation" maxLength={500} defaultValue={compensation} className={field} placeholder="e.g., ₹25,000 per month" /></label>
        <label className="space-y-2 text-sm md:col-span-2">Role description<textarea name="description" required minLength={30} maxLength={10000} rows={9} defaultValue={job?.description} className={field} placeholder="Describe the work, responsibilities, and what applicants should know." /></label>
      </div><Feedback state={state} /><button type="submit" disabled={pending || job?.status === "closed" || (!job && !startups.length)} className="rounded bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary disabled:opacity-50">{pending ? "Saving…" : job ? "Save changes" : "Create draft"}</button>
    </form>
    {job && <section className="rounded-xl border border-outline bg-surface-container p-5 md:p-8"><h2 className="font-headline text-xl">Publication</h2><p className="mt-2 text-sm text-on-surface-variant">A published startup is required before publishing a role. Closing a role ends new applications but retains review history.</p><div className="mt-4 flex flex-wrap gap-3">{job.status === "draft" && <form action={publish}><button disabled={publishing} className="rounded bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary disabled:opacity-50">{publishing ? "Publishing…" : "Publish job"}</button><Feedback state={published} /></form>}{job.status !== "closed" && <form action={close}><button disabled={closing} className="rounded border border-outline px-5 py-2.5 text-sm disabled:opacity-50">{closing ? "Closing…" : "Close job"}</button><Feedback state={closed} /></form>}<Link href={`/dashboard/jobs/${job.id}/applications`} className="rounded border border-outline px-5 py-2.5 text-sm">Review applications</Link></div></section>}
  </div>;
}

export function ApplyForm({ jobId, resumes }: { jobId: string; resumes: { id: string; created_at: string }[] }) {
  const router = useRouter();
  const [state, submit, pending] = useActionState(applyToJob.bind(null, jobId), initialResult);
  useEffect(() => { if (state.ok) router.refresh(); }, [state, router]);
  return <form id="apply-form" action={submit} className="space-y-4 rounded-xl border border-outline bg-surface-container p-5 md:p-8"><h2 className="font-headline text-xl">Submit application</h2><p className="text-sm text-on-surface-variant">Your profile, cover note, and selected private resume will be shared with this startup&apos;s Founder.</p>{!resumes.length ? <p className="text-sm">Upload a private PDF resume first. <Link href="/dashboard/resumes" className="text-on-primary-container underline">Manage resumes</Link></p> : <><label className="block space-y-2 text-sm">Resume<select name="resume_document_id" required className={field}>{resumes.map((r, i) => <option key={r.id} value={r.id}>Resume {i + 1} · {new Date(r.created_at).toLocaleDateString("en-GB", { timeZone: "UTC" })}</option>)}</select></label><label className="block space-y-2 text-sm">Cover note (optional)<textarea name="cover_note" rows={5} maxLength={3000} className={field} placeholder="Why are you interested in this role?" /></label><button disabled={pending} className="rounded bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary disabled:opacity-50">{pending ? "Submitting…" : "Submit application"}</button></>}<Feedback state={state} /></form>;
}

export function ResumeControls({ resumes }: { resumes: { id: string; status: string; size_bytes: number; created_at: string }[] }) {
  const router = useRouter();
  const [state, submit, pending] = useActionState(uploadResume, initialResult);
  useEffect(() => { if (state.ok) router.refresh(); }, [state, router]);
  return <div className="space-y-5"><form action={submit} className="space-y-4 rounded-xl border border-dashed border-outline bg-surface-container p-5 md:p-8"><h2 className="font-headline text-xl">Upload private resume</h2><p className="text-sm text-on-surface-variant">PDF only, up to 10 MB. Only you and Founders receiving your application can open it.</p><input name="resume" type="file" accept="application/pdf,.pdf" required className="block w-full rounded border border-outline bg-surface-container-low p-2 text-sm" /><button disabled={pending} className="rounded bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary disabled:opacity-50">{pending ? "Uploading…" : "Upload resume"}</button><Feedback state={state} /></form><section className="space-y-3"><h2 className="font-headline text-xl">Your resume records</h2>{!resumes.length ? <p className="rounded border border-outline bg-surface-container p-5 text-on-surface-variant">No resumes uploaded yet.</p> : resumes.map((resume, i) => <div key={resume.id} className="flex flex-wrap items-center justify-between gap-3 rounded border border-outline bg-surface-container p-4"><div><p>Resume {i + 1} <span className="ml-2 text-xs capitalize text-on-surface-variant">{resume.status}</span></p><p className="text-xs text-on-surface-variant">{Math.ceil(resume.size_bytes / 1024)} KB · {new Date(resume.created_at).toLocaleDateString("en-GB", { timeZone: "UTC" })}</p></div><div className="flex items-center gap-3">{resume.status === "active" && <a href={`/api/resumes/${resume.id}/open`} target="_blank" rel="noopener noreferrer" className="text-sm text-on-primary-container underline">View PDF</a>}<RemoveResume id={resume.id} /></div></div>)}</section></div>;
}

function RemoveResume({ id }: { id: string }) {
  const router = useRouter();
  const [state, submit, pending] = useActionState(removeResume.bind(null, id), initialResult);
  useEffect(() => { if (state.ok) router.refresh(); }, [state, router]);
  return <form action={submit}><button disabled={pending} className="text-sm text-error disabled:opacity-50">{pending ? "Removing…" : "Remove"}</button><Feedback state={state} /></form>;
}

export function ApplicationDecision({ jobId, applicationId, status }: { jobId: string; applicationId: string; status: string }) {
  const router = useRouter();
  const [state, submit, pending] = useActionState(updateApplication.bind(null, jobId, applicationId), initialResult);
  useEffect(() => { if (state.ok) router.refresh(); }, [state, router]);
  if (status === "rejected" || status === "withdrawn") return null;
  return <form action={submit} className="flex flex-wrap items-end gap-2"><label className="space-y-1 text-xs">Decision<select name="next" defaultValue={status === "submitted" ? "reviewing" : status} className={field}><option value="reviewing">Reviewing</option><option value="shortlisted">Shortlisted</option><option value="rejected">Rejected</option></select></label><button disabled={pending} className="rounded bg-primary px-3 py-2.5 text-sm text-on-primary disabled:opacity-50">{pending ? "Saving…" : "Update"}</button><Feedback state={state} /></form>;
}
