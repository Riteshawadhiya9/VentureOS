import "server-only";
import { createHash } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { validateGroundedAnswer, type Evidence, type GroundedAnswer } from "./providers";

// Operators explicitly approve SHA-256 hashes of exact public questions. Empty by default.
const approvedQuestionHashes = () => new Set((process.env.COPILOT_APPROVED_PUBLIC_CACHE_QUESTION_HASHES ?? "")
  .split(",").map(value => value.trim().toLowerCase()).filter(value => /^[a-f0-9]{64}$/.test(value)));
type Source = { chunk_id: string; source_id: string; source_version: number; content: string; visibility: string };

export function publicCacheContext(question: string, rows: Source[]) {
  const questionHash = createHash("sha256").update(question).digest("hex");
  if (!approvedQuestionHashes().has(questionHash) || !rows.length || rows.some(row => row.visibility !== "public")) return null;
  const evidence = rows.map(row => ({
    chunkId: row.chunk_id, sourceId: row.source_id, version: row.source_version,
    hash: createHash("sha256").update(row.content).digest("hex"),
  }));
  const key = createHash("sha256").update(JSON.stringify(["copilot-public-v1", question, evidence])).digest("hex");
  return { key, evidence };
}

export async function readPublicCache(context: NonNullable<ReturnType<typeof publicCacheContext>>, evidence: Evidence[]): Promise<GroundedAnswer | null> {
  const { data, error } = await createSupabaseAdminClient().rpc("copilot_cache_get", { p_key: context.key });
  if (error || !data || typeof data !== "object" || Array.isArray(data) || !("answer" in data)) return null;
  try { return validateGroundedAnswer(data.answer, evidence); } catch { return null; }
}

export async function writePublicCache(context: NonNullable<ReturnType<typeof publicCacheContext>>, answer: GroundedAnswer) {
  if (!answer.citations.length) return;
  await createSupabaseAdminClient().rpc("copilot_cache_put", {
    p_key: context.key, p_answer: answer, p_evidence: context.evidence,
  });
}
