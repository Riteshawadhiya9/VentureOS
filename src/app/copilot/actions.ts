"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { embedText, generateGroundedAnswer, type Evidence } from "@/lib/copilot/providers";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_MESSAGE = 4000;
const PAGE_SIZE = 40;
const TIMESTAMP_CURSOR = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;
type Citation = { chunkId: string; sourceId: string; title: string; pageNumber: number | null; version: number; href: string | null };
type Retrieved = { chunk_id: string; source_id: string; source_title: string; source_version: number; page_number: number | null; content: string; visibility: "public" | "private"; external_processing_approved: boolean; source_url: string | null; source_document_id: string | null; source_kind: string; document_kind: string | null; similarity: number };

async function currentMember() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) return { client, user: null, message: "Sign in with a confirmed account to use Venture Copilot." };
  const { data: profile, error } = await client.from("profiles").select("onboarding_status").eq("user_id", user.id).maybeSingle();
  if (error || profile?.onboarding_status !== "complete") return { client, user: null, message: "Complete your profile before using Venture Copilot." };
  return { client, user, message: "" };
}

export async function createCopilotConversation() {
  const { client, user, message } = await currentMember();
  if (!user) return { ok: false as const, message };
  const { data, error } = await client.from("copilot_conversations").insert({ owner_id: user.id, title: "New conversation" }).select("id,title,updated_at").single();
  if (error || !data) return { ok: false as const, message: "A new conversation could not be created." };
  revalidatePath("/copilot");
  return { ok: true as const, conversation: data };
}

export async function loadOlderCopilotMessages(conversationId: string, before: string, beforeId: string) {
  if (!UUID.test(conversationId) || !UUID.test(beforeId) || before.length > 40 || !TIMESTAMP_CURSOR.test(before) || !Number.isFinite(Date.parse(before))) return { ok: false as const, message: "Conversation history cursor is invalid." };
  const { client, user, message } = await currentMember();
  if (!user) return { ok: false as const, message };
  const { data, error } = await client.from("copilot_messages").select("id,role,content,citations,created_at")
    .eq("conversation_id", conversationId).or(`created_at.lt.${before},and(created_at.eq.${before},id.lt.${beforeId})`)
    .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(PAGE_SIZE + 1);
  if (error) return { ok: false as const, message: "Earlier messages could not be loaded." };
  const page = (data ?? []).slice(0, PAGE_SIZE).reverse();
  return { ok: true as const, rows: page, hasMore: (data ?? []).length > PAGE_SIZE };
}

export async function sendCopilotMessage(conversationId: string, content: string, requestKey: string, externalConsent: boolean) {
  const question = content.trim();
  if (!UUID.test(conversationId) || !UUID.test(requestKey) || question.length < 1 || question.length > MAX_MESSAGE) {
    return { ok: false as const, message: `Messages must contain 1–${MAX_MESSAGE} characters.` };
  }
  if (externalConsent !== true || process.env.COPILOT_EXTERNAL_PROCESSING_ENABLED !== "true") {
    return { ok: false as const, message: "External AI processing is not enabled. Your question was not sent." };
  }
  if (!process.env.GEMINI_API_KEY || process.env.COPILOT_GEMINI_FREE_TIER_CONFIRMED !== "true") {
    return { ok: false as const, message: "No verified no-cost embedding provider is configured. Your question was not sent." };
  }
  const { client, user, message } = await currentMember();
  if (!user) return { ok: false as const, message };
  const { data: conversation, error: conversationError } = await client.from("copilot_conversations").select("id,title").eq("id", conversationId).maybeSingle();
  if (conversationError || !conversation) return { ok: false as const, message: "Conversation unavailable." };
  const { data: inserted, error: insertError } = await client.from("copilot_messages").insert({
    conversation_id: conversationId, author_id: user.id, role: "user", content: question, request_key: requestKey,
  }).select("id,created_at").single();
  if (insertError?.code === "23505") return { ok: false as const, message: "This request was already submitted." };
  if (insertError || !inserted) return { ok: false as const, message: "Your message could not be saved." };

  try {
    const embedding = await embedText(question, true);
    const retrieved = await client.rpc("copilot_retrieve", { p_embedding: embedding, p_limit: 8 });
    if (retrieved.error) return { ok: false as const, message: "Approved sources could not be searched right now." };
    const evidence: Evidence[] = ((retrieved.data ?? []) as Retrieved[]).map(row => ({
      chunkId: row.chunk_id, title: row.source_title, content: row.content, pageNumber: row.page_number,
      visibility: row.visibility, externalProcessingApproved: row.external_processing_approved,
    }));
    const externalEvidence = evidence.filter(item => item.visibility === "public" || (process.env.COPILOT_PRIVATE_CONTEXT_ENABLED === "true" && item.externalProcessingApproved));
    if (!externalEvidence.length) {
      const admin = createSupabaseAdminClient();
      const saved = await admin.rpc("copilot_store_answer", {
        p_conversation_id: conversationId, p_owner_id: user.id, p_content: "I could not find an approved source that supports an answer. Try asking about published VentureOS guidance or a source you are authorized to view.",
        p_citations: [], p_evidence: [], p_provider: "local-abstention", p_model: "none", p_input_tokens: null, p_output_tokens: null, p_latency_ms: 0,
      });
      if (saved.error) return { ok: false as const, message: "The answer could not be saved." };
      const { data: authorizedAnswer, error: answerReadError } = await client.from("copilot_messages")
        .select("id,role,content,citations,created_at").eq("id", saved.data).maybeSingle();
      if (answerReadError || !authorizedAnswer) return { ok: false as const, message: "Source access changed while the answer was being prepared. The answer is unavailable." };
      revalidatePath("/copilot");
      return { ok: true as const, answer: authorizedAnswer };
    }
    const generated = await generateGroundedAnswer(question, externalEvidence, true);
    const citationRows: Citation[] = generated.citations.map(id => {
      const source = externalEvidence.find(item => item.chunkId === id)!;
      const row = ((retrieved.data ?? []) as Retrieved[]).find(item => item.chunk_id === id)!;
      const pageFragment = source.pageNumber ? `#page=${source.pageNumber}` : "";
      const href = row.visibility === "private" && row.source_document_id
        ? `${row.document_kind === "pitch_deck" ? "/api/pitch-decks" : "/api/resumes"}/${row.source_document_id}/open${pageFragment}`
        : row.source_url && /^https:\/\//i.test(row.source_url) ? `${row.source_url}${pageFragment}` : null;
      return { chunkId: id, sourceId: row.source_id, title: source.title, pageNumber: source.pageNumber, version: row.source_version, href };
    });
    const fresh = await client.rpc("copilot_retrieve", { p_embedding: embedding, p_limit: 8 });
    const freshRows = (fresh.data ?? []) as Retrieved[];
    const freshEvidence = new Map(freshRows.map(row => [row.chunk_id, row]));
    if (fresh.error || generated.citations.some(id => {
      const row = freshEvidence.get(id);
      return !row || (row.visibility === "private" && (process.env.COPILOT_PRIVATE_CONTEXT_ENABLED !== "true" || !row.external_processing_approved));
    })) {
      return { ok: false as const, message: "Source access changed while the answer was being prepared. Please try again." };
    }
    const admin = createSupabaseAdminClient();
    const saved = await admin.rpc("copilot_store_answer", {
      p_conversation_id: conversationId, p_owner_id: user.id, p_content: generated.answer, p_citations: citationRows,
      p_evidence: externalEvidence.map(item => {
        const row = ((retrieved.data ?? []) as Retrieved[]).find(result => result.chunk_id === item.chunkId)!;
        return { chunkId: row.chunk_id, sourceId: row.source_id, version: row.source_version };
      }),
      p_provider: generated.provider, p_model: generated.model, p_input_tokens: generated.inputTokens,
      p_output_tokens: generated.outputTokens, p_latency_ms: generated.latencyMs,
    });
    if (saved.error) return { ok: false as const, message: "The answer could not be saved." };
    const { data: authorizedAnswer, error: answerReadError } = await client.from("copilot_messages")
      .select("id,role,content,citations,created_at").eq("id", saved.data).maybeSingle();
    if (answerReadError || !authorizedAnswer) return { ok: false as const, message: "Source access changed while the answer was being prepared. The answer is unavailable." };
    if (conversation.title === "New conversation") {
      await client.from("copilot_conversations").update({ title: question.slice(0, 90) }).eq("id", conversationId);
    }
    revalidatePath("/copilot");
    return { ok: true as const, answer: authorizedAnswer };
  } catch {
    return { ok: false as const, message: "The assistant is temporarily unavailable. Your saved question remains in this conversation." };
  }
}

export async function listMoreCopilotConversations(beforeUpdatedAt: string, beforeId: string) {
  if (!UUID.test(beforeId) || beforeUpdatedAt.length > 40 || !TIMESTAMP_CURSOR.test(beforeUpdatedAt) || !Number.isFinite(Date.parse(beforeUpdatedAt))) return { ok: false as const, message: "Conversation list cursor is invalid." };
  const { client, user, message } = await currentMember();
  if (!user) return { ok: false as const, message };
  const { data, error } = await client.from("copilot_conversations").select("id,title,updated_at")
    .or(`updated_at.lt.${beforeUpdatedAt},and(updated_at.eq.${beforeUpdatedAt},id.lt.${beforeId})`)
    .order("updated_at", { ascending: false }).order("id", { ascending: false }).limit(21);
  if (error) return { ok: false as const, message: "Conversation history could not be loaded." };
  return { ok: true as const, rows: (data ?? []).slice(0, 20), hasMore: (data ?? []).length > 20 };
}
