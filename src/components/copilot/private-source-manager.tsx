"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createPrivateDocumentSource, revokePrivateSource } from "@/app/admin/knowledge/actions";

type Document = { id: string; kind: string; created_at: string };
type Source = { id: string; title: string; document_id: string | null; status: string; ingestion_status: string; source_version: number; external_processing_approved_at: string | null; external_processing_approved_by: string | null };

export default function PrivateSourceManager({ documents, sources }: { documents: Document[]; sources: Source[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  const indexed = new Set(sources.map(source => source.document_id));

  async function run(id: string, work: () => Promise<{ ok: boolean; message: string }>) {
    if (busy) return;
    setBusy(id); setNotice(""); setError(false);
    try { const result = await work(); setNotice(result.message); setError(!result.ok); if (result.ok) router.refresh(); }
    catch { setNotice("Private source operation failed safely."); setError(true); }
    finally { setBusy(""); }
  }

  return <div className="space-y-6">
    <section className="rounded-xl border border-accent/40 bg-accent/5 p-5"><h2 className="font-headline text-lg">External processing disclosure</h2><p className="mt-2 text-sm leading-6 text-on-surface-variant">Private documents are not sent to external AI providers. You can revoke existing source registrations and remove indexed chunks.</p><p className="mt-2 text-xs text-on-surface-variant">Enabling private external processing requires a separate security review.</p></section>
    {notice && <p role={error ? "alert" : "status"} className={`rounded-md border p-3 text-sm ${error ? "border-error/40 text-error" : "border-primary/40 text-on-primary-container"}`}>{notice}</p>}
    <section className="space-y-3"><h2 className="font-headline text-xl">Your active documents</h2>{documents.length ? documents.map(doc => <article key={doc.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline bg-surface-container p-4"><div><p className="font-medium">{doc.kind === "pitch_deck" ? "Pitch deck" : "Resume"}</p><p className="mt-1 font-mono text-xs text-on-surface-variant">{doc.id}</p></div>{indexed.has(doc.id) ? <span className="text-xs text-on-surface-variant">Already registered below</span> : <button type="button" disabled={!!busy} onClick={() => void run(doc.id, () => createPrivateDocumentSource(doc.id))} className="rounded-md border border-outline px-3 py-2 text-sm text-on-primary-container hover:border-primary disabled:opacity-50">{busy === doc.id ? "Adding…" : "Add private source"}</button>}</article>) : <p className="rounded-lg border border-dashed border-outline p-5 text-sm text-on-surface-variant">No active document type is available for this role. Founders can add their deck; Talent can add their resume.</p>}</section>
    <section className="space-y-3"><h2 className="font-headline text-xl">Registered sources</h2>{sources.length ? sources.map(source => {
      return <article key={source.id} className="space-y-4 rounded-xl border border-outline bg-surface-container p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-medium">{source.title}</h3><p className="mt-1 text-xs text-on-surface-variant">{source.status} · {source.ingestion_status} · version {source.source_version}</p></div><button type="button" disabled={!!busy || source.status === "revoked"} onClick={() => void run(source.id, () => revokePrivateSource(source.id))} className="rounded-md border border-error/50 px-3 py-2 text-xs text-error disabled:opacity-50">Revoke and remove index</button></div>
        {source.status !== "revoked" && <p className="text-xs text-on-surface-variant">Private external indexing is disabled.</p>}
      </article>;
    }) : <p className="rounded-lg border border-dashed border-outline p-5 text-sm text-on-surface-variant">No private sources have been registered.</p>}</section>
  </div>;
}
