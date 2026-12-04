"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { decideDeckAccess, removeDeck, uploadDeck } from "@/app/dashboard/pitch-decks/actions";
import { requestDeckAccess } from "@/app/pitch-deck-actions";
import { initialResult, type Result } from "@/lib/profile/validation";

function Feedback({ result }: { result: Result }) {
  return result.message ? <p role={result.ok ? "status" : "alert"} className={`mt-2 text-sm ${result.ok ? "text-on-primary-container" : "text-error"}`}>{result.message}</p> : null;
}

export function DeckUpload({ startupId, replaceId }: { startupId: string; replaceId: string | null }) {
  const router = useRouter();
  const [result, submit, pending] = useActionState(uploadDeck.bind(null, startupId, replaceId), initialResult);
  useEffect(() => { if (result.ok) router.refresh(); }, [result, router]);
  return <form action={submit} className="space-y-3 rounded-lg border border-dashed border-outline bg-surface-container-low p-5">
    <label htmlFor="deck-file" className="block text-sm font-medium">{replaceId ? "Replace active deck" : "Upload private deck"}</label>
    <input id="deck-file" name="deck" type="file" accept="application/pdf,.pdf" required className="block w-full rounded border border-outline bg-surface-container p-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-primary-container file:px-3 file:py-2 file:text-on-primary-container" />
    <p className="text-xs text-on-surface-variant">PDF only, up to 20 MB. Replacing a deck ends access to its previous version.</p>
    <button type="submit" disabled={pending} className="rounded bg-primary px-4 py-2 text-sm font-semibold text-on-primary disabled:opacity-60">{pending ? "Uploading…" : replaceId ? "Replace deck" : "Upload deck"}</button>
    <Feedback result={result} />
  </form>;
}

export function DeckRemove({ documentId, retry = false }: { documentId: string; retry?: boolean }) {
  const router = useRouter();
  const [result, submit, pending] = useActionState(removeDeck.bind(null, documentId), initialResult);
  useEffect(() => { if (result.ok) router.refresh(); }, [result, router]);
  return <form action={submit}><button type="submit" disabled={pending} className="rounded border border-outline px-3 py-2 text-sm text-error hover:bg-surface-container-high disabled:opacity-60">{pending ? "Removing…" : retry ? "Retry file removal" : "Remove deck"}</button><Feedback result={result} /></form>;
}

export function DeckDecision({ documentId, requesterId, decision }: { documentId: string; requesterId: string; decision: "approved" | "denied" | "revoked" }) {
  const router = useRouter();
  const [result, submit, pending] = useActionState(decideDeckAccess.bind(null, documentId, requesterId, decision), initialResult);
  useEffect(() => { if (result.ok) router.refresh(); }, [result, router]);
  const label = decision === "approved" ? "Approve access" : decision === "denied" ? "Decline" : "Revoke access";
  return <form action={submit}><button type="submit" disabled={pending} className={`rounded px-3 py-2 text-sm disabled:opacity-60 ${decision === "approved" ? "bg-primary text-on-primary" : "border border-outline text-on-surface-variant hover:text-on-surface"}`}>{pending ? "Updating…" : label}</button><Feedback result={result} /></form>;
}

export function DeckRequest({ startupId, documentId, status }: { startupId: string; documentId: string | null; status: string | null }) {
  const router = useRouter();
  const [result, submit, pending] = useActionState(requestDeckAccess.bind(null, startupId), initialResult);
  useEffect(() => { if (result.ok) router.refresh(); }, [result, router]);
  if (!documentId) return <p className="text-sm text-on-surface-variant">No pitch deck is available for requests yet.</p>;
  return <div className="space-y-2">
    {status === "approved" ? <a href={`/api/pitch-decks/${documentId}/open`} target="_blank" rel="noopener noreferrer" className="inline-block rounded bg-primary px-4 py-2 text-sm font-semibold text-on-primary">View approved deck</a> : status === "pending" ? <p className="text-sm text-on-surface-variant">Your access request is pending Founder review.</p> : <form action={submit}><button type="submit" disabled={pending} className="rounded border border-outline bg-primary-container px-4 py-2 text-sm font-medium text-on-primary-container disabled:opacity-60">{pending ? "Requesting…" : status === "available" ? "Request pitch deck access" : "Request access again"}</button></form>}
    <Feedback result={result} />
    <p className="text-xs text-on-surface-variant">Approval is required. Viewing links expire after 60 seconds.</p>
  </div>;
}
