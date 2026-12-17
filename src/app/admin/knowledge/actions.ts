"use server";

import { revalidatePath } from "next/cache";
import { createHash } from "node:crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hasAdminAccess } from "@/lib/auth/admin";
import { chunkPdfPages, extractPdfPages, fetchApprovedPdf } from "@/lib/copilot/pdf";
import { embedText } from "@/lib/copilot/providers";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function adminClient() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at || !await hasAdminAccess(client)) return null;
  return { client, user };
}

function approvedHosts(name: "COPILOT_ALLOWED_PDF_HOSTS" | "COPILOT_ALLOWED_SOURCE_HOSTS") {
  return (process.env[name] ?? "").split(",").map(item => item.trim().toLowerCase()).filter(Boolean);
}

function isAllowedHttpsUrl(value: string, hosts: string[]) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port && hosts.includes(url.hostname.toLowerCase());
  } catch { return false; }
}

async function indexPages(sourceId: string, expectedVersion: number, pages: { pageNumber: number; text: string }[], bytes: Uint8Array) {
  const chunks = chunkPdfPages(pages);
  if (!chunks.length || !process.env.GEMINI_API_KEY || process.env.COPILOT_GEMINI_FREE_TIER_CONFIRMED !== "true" || process.env.COPILOT_EXTERNAL_PROCESSING_ENABLED !== "true") {
    return { ok: false as const, message: "A verified no-cost embedding provider is not enabled. No document text was indexed." };
  }
  const indexed = [];
  for (const chunk of chunks) {
    const embedding = await embedText(chunk.content, true, {}, "RETRIEVAL_DOCUMENT");
    indexed.push({ ...chunk, embedding });
  }
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("replace_knowledge_source_index", {
    p_source_id: sourceId, p_expected_version: expectedVersion, p_sha256: sha256,
    p_chunks: indexed as unknown as import("@/types/database.types").Json,
  });
  if (error || typeof data !== "number") return { ok: false as const, message: "The source index was not saved. The previous version remains intact." };
  revalidatePath("/admin/knowledge"); revalidatePath("/copilot"); revalidatePath("/copilot/sources");
  return { ok: true as const, message: `Source indexed as version ${data} (${chunks.length} page-aware chunks).` };
}

export async function createPublicKnowledgeSource(form: FormData) {
  const admin = await adminClient();
  if (!admin) return { ok: false as const, message: "Admin access with MFA is required." };
  const title = String(form.get("title") ?? "").trim();
  const sourceUrl = String(form.get("sourceUrl") ?? "").trim() || null;
  const isPdf = form.get("kind") === "pdf";
  if (title.length < 1 || title.length > 200 || (sourceUrl && !isAllowedHttpsUrl(sourceUrl, approvedHosts("COPILOT_ALLOWED_SOURCE_HOSTS"))) || (isPdf && (!sourceUrl || !isAllowedHttpsUrl(sourceUrl, approvedHosts("COPILOT_ALLOWED_PDF_HOSTS"))))) {
    return { ok: false as const, message: "Use a title and an approved HTTPS source URL. PDF hosts must be explicitly allowlisted." };
  }
  const { error } = await admin.client.from("knowledge_sources").insert({
    title, source_kind: isPdf ? "public_pdf" : "platform_public", visibility: "public", source_url: sourceUrl,
    status: "draft", ingestion_status: "pending", created_by: admin.user.id,
  });
  if (error) return { ok: false as const, message: "The knowledge source could not be created." };
  revalidatePath("/admin/knowledge");
  return { ok: true as const, message: "Draft source created. Review its owner and content before indexing." };
}

export async function ingestPublicKnowledgeSource(sourceId: string, textContent: string, externalConsent: boolean) {
  if (!UUID.test(sourceId) || !externalConsent) return { ok: false as const, message: "Confirm external processing before indexing public source text." };
  const admin = await adminClient();
  if (!admin) return { ok: false as const, message: "Admin access with MFA is required." };
  const { data: source } = await admin.client.from("knowledge_sources").select("id,title,source_kind,source_url,source_version,status,visibility").eq("id", sourceId).maybeSingle();
  if (!source || source.visibility !== "public" || source.status === "revoked" || source.status === "deleted") return { ok: false as const, message: "Source unavailable." };
  let pages: { pageNumber: number; text: string }[];
  let bytes: Uint8Array;
  try {
    if (source.source_kind === "public_pdf") {
      if (!source.source_url || !isAllowedHttpsUrl(source.source_url, approvedHosts("COPILOT_ALLOWED_PDF_HOSTS"))) return { ok: false as const, message: "Source host is no longer allowlisted." };
      bytes = await fetchApprovedPdf(source.source_url, approvedHosts("COPILOT_ALLOWED_PDF_HOSTS"));
      pages = await extractPdfPages(bytes);
    } else {
      if (textContent.length < 1 || textContent.length > 250000) return { ok: false as const, message: "Public source text must contain 1–250,000 characters." };
      bytes = new TextEncoder().encode(textContent);
      pages = [{ pageNumber: 1, text: textContent }];
    }
    const result = await indexPages(source.id, source.source_version, pages, bytes);
    revalidatePath("/admin/knowledge");
    return result;
  } catch {
    return { ok: false as const, message: "Indexing failed safely. No partial source version was published." };
  }
}

export async function createPrivateDocumentSource(documentId: string) {
  if (!UUID.test(documentId)) return { ok: false as const, message: "Document unavailable." };
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) return { ok: false as const, message: "Sign in to add a private source." };
  const { data: doc } = await client.from("documents").select("id,owner_id,kind,status").eq("id", documentId).eq("owner_id", user.id).eq("status", "active").maybeSingle();
  if (!doc || !["pitch_deck", "resume"].includes(doc.kind)) return { ok: false as const, message: "Only your own active deck or resume can be added." };
  const { data: profile } = await client.from("profiles").select("role,onboarding_status").eq("user_id", user.id).maybeSingle();
  if (profile?.onboarding_status !== "complete" || (doc.kind === "pitch_deck" && profile.role !== "founder") || (doc.kind === "resume" && profile.role !== "talent")) return { ok: false as const, message: "Your current role cannot index this document type." };
  const { error } = await client.from("knowledge_sources").insert({
    title: doc.kind === "pitch_deck" ? "My private pitch deck" : "My private resume", source_kind: "private_document",
    visibility: "private", owner_id: user.id, document_id: doc.id, status: "draft", ingestion_status: "pending", created_by: user.id,
  });
  if (error) return { ok: false as const, message: "A private source could not be added. It may already be registered." };
  revalidatePath("/copilot/sources");
  return { ok: true as const, message: "Private source created. It will not be shared with an AI provider until you approve external processing." };
}

export async function setPrivateSourceConsent(sourceId: string, approved: boolean) {
  if (!UUID.test(sourceId) || typeof approved !== "boolean") return { ok: false as const, message: "Source unavailable." };
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) return { ok: false as const, message: "Sign in to manage your source." };
  const { error } = await client.rpc("copilot_set_private_source_consent", { p_source_id: sourceId, p_approved: approved });
  if (error) return { ok: false as const, message: "Source unavailable." };
  revalidatePath("/copilot/sources"); revalidatePath("/copilot");
  return { ok: true as const, message: approved ? "External processing approved for this source." : "External processing consent withdrawn." };
}

export async function revokePrivateSource(sourceId: string) {
  if (!UUID.test(sourceId)) return { ok: false as const, message: "Source unavailable." };
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) return { ok: false as const, message: "Sign in to manage your source." };
  const { error } = await client.rpc("copilot_revoke_private_source", { p_source_id: sourceId });
  if (error) return { ok: false as const, message: "Source unavailable." };
  revalidatePath("/copilot/sources"); revalidatePath("/copilot");
  return { ok: true as const, message: "Private source revoked and indexed chunks removed." };
}

export async function ingestPrivateDocumentSource(sourceId: string) {
  if (!UUID.test(sourceId)) return { ok: false as const, message: "Source unavailable." };
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) return { ok: false as const, message: "Sign in to index your source." };
  if (process.env.COPILOT_PRIVATE_CONTEXT_ENABLED !== "true") return { ok: false as const, message: "Private document indexing is disabled until its data-processing gate is approved." };
  const { data: source } = await client.from("knowledge_sources").select("id,document_id,source_version,owner_id,external_processing_approved_at,external_processing_approved_by,status").eq("id", sourceId).eq("owner_id", user.id).maybeSingle();
  if (!source || source.status === "revoked" || !source.document_id || !source.external_processing_approved_at || source.external_processing_approved_by !== user.id) {
    return { ok: false as const, message: "Owner approval for external embedding is required before indexing." };
  }
  const { data: doc } = await client.from("documents").select("id,kind,storage_key,status").eq("id", source.document_id).eq("owner_id", user.id).eq("status", "active").maybeSingle();
  if (!doc) return { ok: false as const, message: "The document is no longer available to you." };
  const bucket = doc.kind === "pitch_deck" ? "pitch-decks" : "resumes";
  const { data: blob, error } = await client.storage.from(bucket).download(doc.storage_key);
  if (error || !blob || blob.size > 10 * 1024 * 1024) return { ok: false as const, message: "The private PDF could not be read." };
  try {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const pages = await extractPdfPages(bytes);
    const result = await indexPages(source.id, source.source_version, pages, bytes);
    revalidatePath("/copilot/sources"); revalidatePath("/copilot");
    return result;
  } catch {
    return { ok: false as const, message: "Indexing failed safely. No partial source version was published." };
  }
}
