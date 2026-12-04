"use server";

import { revalidatePath } from "next/cache";
import { founderContext } from "@/lib/startups/server";
import type { Result } from "@/lib/profile/validation";

const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const bucket = "pitch-decks";

async function pdfName(file: File) {
  if (!file.size || file.size > 20 * 1024 * 1024) throw new Error("Choose a PDF no larger than 20 MB.");
  if (file.type !== "application/pdf" || !/\.pdf$/i.test(file.name)) throw new Error("Choose a PDF file.");
  const start = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  const end = new TextDecoder("latin1").decode(await file.slice(Math.max(0, file.size - 2048)).arrayBuffer());
  if (String.fromCharCode(...start) !== "%PDF-" || !end.includes("%%EOF")) throw new Error("The file does not appear to be a valid PDF.");
  const base = file.name.replace(/\\/g, "/").split("/").pop()!.slice(0, -4).normalize("NFKD")
    .replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "pitch-deck";
  return `${crypto.randomUUID()}-${base}.pdf`;
}

function refresh(startupId: string) {
  revalidatePath("/dashboard/pitch-decks");
  revalidatePath("/dashboard/founder");
  revalidatePath("/startups", "page");
  revalidatePath(`/dashboard/startups/${startupId}/edit`);
}

export async function uploadDeck(startupId: string, replaceId: string | null, _previous: Result, form: FormData): Promise<Result> {
  void _previous;
  try {
    if (!idPattern.test(startupId) || (replaceId && !idPattern.test(replaceId))) throw new Error("Invalid deck selection.");
    const { client, user } = await founderContext();
    const { data: startup, error: startupError } = await client.from("startups").select("id,status").eq("id", startupId).eq("owner_id", user.id).maybeSingle();
    if (startupError || !startup || !["draft", "published"].includes(startup.status)) throw new Error("This startup is not available for deck uploads.");
    const { data: active, error: activeError } = await client.from("documents").select("id,storage_key").eq("startup_id", startupId).eq("owner_id", user.id).eq("kind", "pitch_deck").eq("status", "active").order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (activeError) throw new Error("Could not check the current deck.");
    if ((active?.id ?? null) !== replaceId) throw new Error("The active deck changed. Refresh before uploading.");
    const file = form.get("deck");
    if (!(file instanceof File)) throw new Error("Choose a PDF deck.");
    const name = await pdfName(file);
    const path = `${user.id}/${startupId}/${name}`;
    const { error: uploaded } = await client.storage.from(bucket).upload(path, file, { contentType: "application/pdf", upsert: false });
    if (uploaded) throw new Error("The private deck upload failed. Please retry.");
    const newId = crypto.randomUUID();
    const { error: inserted } = await client.from("documents").insert({ id: newId, owner_id: user.id, startup_id: startupId, kind: "pitch_deck", storage_key: path, mime_type: "application/pdf", size_bytes: file.size, status: "active" });
    if (inserted) {
      await client.storage.from(bucket).remove([path]);
      throw new Error("Deck metadata could not be saved. Please retry.");
    }
    if (active) {
      const { data: revoked, error } = await client.from("documents").update({ status: "revoked" }).eq("id", active.id).eq("owner_id", user.id).eq("status", "active").select("id");
      if (error || !revoked?.length) {
        await client.from("documents").update({ status: "revoked" }).eq("id", newId).eq("owner_id", user.id);
        await client.storage.from(bucket).remove([path]);
        throw new Error("The old deck changed. The new upload was cancelled; refresh and retry.");
      }
      const { error: removed } = await client.storage.from(bucket).remove([active.storage_key]);
      refresh(startupId);
      return { ok: true, message: removed ? "New deck active. Previous file cleanup is pending; use Remove file on the old version." : "Pitch deck replaced. Previous access grants do not carry over." };
    }
    refresh(startupId);
    return { ok: true, message: "Private pitch deck uploaded." };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Unable to upload pitch deck." };
  }
}

export async function removeDeck(documentId: string, _previous: Result, _form: FormData): Promise<Result> {
  void _previous; void _form;
  try {
    if (!idPattern.test(documentId)) throw new Error("Invalid deck selection.");
    const { client, user } = await founderContext();
    const { data: deck, error } = await client.from("documents").select("id,startup_id,storage_key,status").eq("id", documentId).eq("owner_id", user.id).eq("kind", "pitch_deck").maybeSingle();
    if (error || !deck?.startup_id) throw new Error("Deck not found in your workspace.");
    if (deck.status === "active") {
      const { data: changed, error: revokeError } = await client.from("documents").update({ status: "revoked" }).eq("id", documentId).eq("owner_id", user.id).eq("status", "active").select("id");
      if (revokeError || !changed?.length) throw new Error("Deck state changed. Refresh and retry.");
    }
    const { error: removeError } = await client.storage.from(bucket).remove([deck.storage_key]);
    refresh(deck.startup_id);
    return removeError ? { ok: false, message: "Access was revoked, but file cleanup failed. Retry Remove file." } : { ok: true, message: "Deck access revoked and private file removed." };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Unable to remove deck." };
  }
}

export async function decideDeckAccess(documentId: string, requesterId: string, decision: "approved" | "denied" | "revoked", _previous: Result, _form: FormData): Promise<Result> {
  void _previous; void _form;
  try {
    if (!idPattern.test(documentId) || !idPattern.test(requesterId)) throw new Error("Invalid access request.");
    const { client, user } = await founderContext();
    const { data: deck, error } = await client.from("documents").select("startup_id,status").eq("id", documentId).eq("owner_id", user.id).eq("kind", "pitch_deck").maybeSingle();
    if (error || !deck || deck.status !== "active" || !deck.startup_id) throw new Error("This deck is unavailable.");
    const expires_at = decision === "approved" ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() : null;
    const expected = decision === "revoked" ? "approved" : "pending";
    const { data: changed, error: updateError } = await client.from("document_access").update({ status: decision, decided_by: user.id, expires_at })
      .eq("document_id", documentId).eq("requester_id", requesterId).eq("status", expected).select("document_id");
    if (updateError || !changed?.length) throw new Error("Request state changed. Refresh and retry.");
    refresh(deck.startup_id);
    return { ok: true, message: decision === "approved" ? "Access approved for seven days." : decision === "denied" ? "Access request declined." : "Access revoked. Previously issued links expire within 60 seconds." };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Unable to decide access." };
  }
}
