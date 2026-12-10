"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { founderContext } from "@/lib/startups/server";
import { talentContext } from "@/lib/jobs/server";
import { listField, textField, type Result } from "@/lib/profile/validation";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const types = ["full_time", "part_time", "internship", "contract"];
const statuses = ["reviewing", "shortlisted", "rejected"];

function fields(form: FormData) {
  const title = textField(form, "title", 160, true);
  const description = textField(form, "description", 10000, true);
  const employment_type = textField(form, "employment_type", 20, true);
  const location = textField(form, "location", 120);
  const skills = listField(form, "skills");
  const summary = textField(form, "compensation", 500);
  if (title.length < 3 || description.length < 30 || !types.includes(employment_type)) throw new Error("Add a title, at least 30 description characters, and a valid employment type.");
  return { title, description, employment_type, location: location || null, skills, compensation: summary ? { summary } : null };
}

function refreshJob(id: string) {
  revalidatePath("/dashboard/jobs"); revalidatePath(`/dashboard/jobs/${id}/edit`);
  revalidatePath(`/dashboard/jobs/${id}/applications`); revalidatePath(`/jobs/${id}`);
  revalidatePath("/jobs"); revalidatePath("/dashboard/founder"); revalidatePath("/dashboard/talent");
}

export async function createJob(_: Result, form: FormData): Promise<Result> {
  let id: string;
  try {
    const { client, user } = await founderContext();
    const startupId = textField(form, "startup_id", 36, true);
    if (!uuid.test(startupId)) throw new Error("Choose a startup you own.");
    const { data: startup, error: ownerError } = await client.from("startups").select("id,status").eq("id", startupId).eq("owner_id", user.id).maybeSingle();
    if (ownerError || !startup || !["draft", "published"].includes(startup.status)) throw new Error("Choose an active startup you own.");
    id = crypto.randomUUID();
    const { error } = await client.from("jobs").insert({ id, startup_id: startupId, creator_id: user.id, ...fields(form), status: "draft" });
    if (error) throw new Error("Job draft could not be created.");
  } catch (error) { return { ok: false, message: error instanceof Error ? error.message : "Unable to create job." }; }
  refreshJob(id);
  redirect(`/dashboard/jobs/${id}/edit?created=1`);
}

export async function updateJob(id: string, _: Result, form: FormData): Promise<Result> {
  try {
    if (!uuid.test(id)) throw new Error("Invalid job.");
    const { client, user } = await founderContext();
    const { data: current, error: readError } = await client.from("jobs").select("id,status,startups!inner(owner_id)").eq("id", id).eq("startups.owner_id", user.id).maybeSingle();
    if (readError || !current || current.status === "closed") throw new Error("This job cannot be edited.");
    const { data, error } = await client.from("jobs").update(fields(form)).eq("id", id).eq("status", current.status).select("id");
    if (error || !data?.length) throw new Error("Job changed. Refresh and retry.");
    refreshJob(id);
    return { ok: true, message: "Job details saved." };
  } catch (error) { return { ok: false, message: error instanceof Error ? error.message : "Unable to save job." }; }
}

export async function setJobStatus(id: string, next: "published" | "closed", _: Result, _form: FormData): Promise<Result> {
  void _form;
  try {
    if (!uuid.test(id)) throw new Error("Invalid job.");
    const { client, user } = await founderContext();
    const { data: current, error: readError } = await client.from("jobs").select("status,startup_id,startups!inner(owner_id,status)").eq("id", id).eq("startups.owner_id", user.id).maybeSingle();
    if (readError || !current || current.status === "closed") throw new Error("Job is unavailable.");
    if (next === "published" && (current.status !== "draft" || current.startups.status !== "published")) throw new Error("Publish the startup before publishing this draft.");
    const { data, error } = await client.from("jobs").update({ status: next }).eq("id", id).eq("status", current.status).select("id");
    if (error || !data?.length) throw new Error("Job status changed. Refresh and retry.");
    refreshJob(id);
    return { ok: true, message: next === "published" ? "Job published." : "Job closed. Applications remain available for review." };
  } catch (error) { return { ok: false, message: error instanceof Error ? error.message : "Unable to change job status." }; }
}

export async function applyToJob(jobId: string, _: Result, form: FormData): Promise<Result> {
  try {
    if (!uuid.test(jobId)) throw new Error("Invalid job.");
    const { client, user } = await talentContext();
    const resumeId = textField(form, "resume_document_id", 36, true);
    if (!uuid.test(resumeId)) throw new Error("Choose an active resume.");
    const cover_note = textField(form, "cover_note", 3000);
    const { data: resume, error: resumeError } = await client.from("documents").select("id").eq("id", resumeId).eq("owner_id", user.id).eq("kind", "resume").eq("status", "active").maybeSingle();
    if (resumeError || !resume) throw new Error("Choose one of your active resumes.");
    const { data: job, error: jobError } = await client.from("jobs").select("id,startups!inner(status)").eq("id", jobId).eq("status", "published").eq("startups.status", "published").maybeSingle();
    if (jobError || !job) throw new Error("This role is no longer accepting applications.");
    const { error } = await client.from("applications").insert({ job_id: jobId, talent_id: user.id, resume_document_id: resumeId, cover_note: cover_note || null, status: "submitted" });
    if (error?.code === "23505") throw new Error("You have already applied to this role.");
    if (error) throw new Error("Application could not be submitted. Refresh and retry.");
    refreshJob(jobId);
    return { ok: true, message: "Application submitted. Track its status in your Talent workspace." };
  } catch (error) { return { ok: false, message: error instanceof Error ? error.message : "Unable to apply." }; }
}

export async function updateApplication(jobId: string, applicationId: string, _: Result, form: FormData): Promise<Result> {
  try {
    const next = textField(form, "next", 20, true);
    if (![jobId, applicationId].every(id => uuid.test(id)) || !statuses.includes(next)) throw new Error("Invalid application decision.");
    const { client, user } = await founderContext();
    const { data: job, error: jobError } = await client.from("jobs").select("id,startups!inner(owner_id)").eq("id", jobId).eq("startups.owner_id", user.id).maybeSingle();
    if (jobError || !job) throw new Error("Job is not in your workspace.");
    const { data, error } = await client.from("applications").update({ status: next }).eq("id", applicationId).eq("job_id", jobId).in("status", ["submitted", "reviewing", "shortlisted"]).select("id");
    if (error || !data?.length) throw new Error("Application changed. Refresh and retry.");
    refreshJob(jobId);
    return { ok: true, message: "Application status updated." };
  } catch (error) { return { ok: false, message: error instanceof Error ? error.message : "Unable to update application." }; }
}

async function pdfName(file: File) {
  if (!file.size || file.size > 10 * 1024 * 1024 || file.type !== "application/pdf" || !/\.pdf$/i.test(file.name)) throw new Error("Choose a PDF resume no larger than 10 MB.");
  const start = new TextDecoder().decode(await file.slice(0, 5).arrayBuffer());
  const end = new TextDecoder("latin1").decode(await file.slice(Math.max(0, file.size - 2048)).arrayBuffer());
  if (start !== "%PDF-" || !end.includes("%%EOF")) throw new Error("The file does not appear to be a valid PDF.");
  return `${crypto.randomUUID()}-resume.pdf`;
}

export async function uploadResume(_: Result, form: FormData): Promise<Result> {
  try {
    const { client, user } = await talentContext();
    const file = form.get("resume");
    if (!(file instanceof File)) throw new Error("Choose a PDF resume.");
    const path = `${user.id}/${await pdfName(file)}`;
    const { error: uploadError } = await client.storage.from("resumes").upload(path, file, { contentType: "application/pdf", upsert: false });
    if (uploadError) throw new Error("Private resume upload failed.");
    const { error } = await client.from("documents").insert({ owner_id: user.id, kind: "resume", storage_key: path, mime_type: "application/pdf", size_bytes: file.size, status: "active" });
    if (error) { await client.storage.from("resumes").remove([path]); throw new Error("Resume record could not be saved."); }
    revalidatePath("/dashboard/resumes"); revalidatePath("/dashboard/talent");
    return { ok: true, message: "Private resume uploaded." };
  } catch (error) { return { ok: false, message: error instanceof Error ? error.message : "Unable to upload resume." }; }
}

export async function removeResume(id: string, _: Result, _form: FormData): Promise<Result> {
  void _form;
  try {
    if (!uuid.test(id)) throw new Error("Invalid resume.");
    const { client, user } = await talentContext();
    const { data: resume, error } = await client.from("documents").select("storage_key,status").eq("id", id).eq("kind", "resume").eq("owner_id", user.id).maybeSingle();
    if (error || !resume) throw new Error("Resume not found.");
    const { data: linked, error: linkedError } = await client.from("applications").select("id").eq("resume_document_id", id).eq("talent_id", user.id).limit(1);
    if (linkedError || !linked) throw new Error("Could not check existing applications. Please retry.");
    if (linked.length) throw new Error("This resume is attached to an application and must be retained.");
    if (resume.status === "active") {
      const { data, error: revokeError } = await client.from("documents").update({ status: "revoked" }).eq("id", id).eq("owner_id", user.id).eq("status", "active").select("id");
      if (revokeError || !data?.length) throw new Error("Resume changed. Refresh and retry.");
    }
    const { error: removeError } = await client.storage.from("resumes").remove([resume.storage_key]);
    revalidatePath("/dashboard/resumes"); revalidatePath("/dashboard/talent");
    return removeError ? { ok: false, message: "Resume revoked, but file cleanup failed. Retry removal." } : { ok: true, message: "Resume removed." };
  } catch (error) { return { ok: false, message: error instanceof Error ? error.message : "Unable to remove resume." }; }
}
