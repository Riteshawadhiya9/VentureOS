"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createPublicKnowledgeSource, ingestPublicKnowledgeSource } from "@/app/admin/knowledge/actions";

type Source = { id: string; title: string; source_kind: string; visibility: string; source_url: string | null; status: string; ingestion_status: string; source_version: number; updated_at: string };

export default function KnowledgeManager({ sources }: { sources: Source[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusyId("create"); setNotice(""); setError(false);
    try {
      const result = await createPublicKnowledgeSource(new FormData(form));
      setNotice(result.message); setError(!result.ok);
      if (result.ok) { form.reset(); router.refresh(); }
    } catch { setNotice("Source could not be created."); setError(true); }
    finally { setBusyId(""); }
  }

  async function ingest(source: Source, form: HTMLFormElement) {
    if (busyId) return;
    setBusyId(source.id); setNotice(""); setError(false);
    const data = new FormData(form);
    try {
      const result = await ingestPublicKnowledgeSource(source.id, String(data.get("content") ?? ""), data.get("externalConsent") === "on");
      setNotice(result.message); setError(!result.ok);
      if (result.ok) router.refresh();
    } catch { setNotice("Source indexing failed safely."); setError(true); }
    finally { setBusyId(""); }
  }

  return <div className="space-y-8">
    <form onSubmit={create} className="grid gap-4 rounded-xl border border-outline bg-surface-container p-5 md:grid-cols-2">
      <div className="md:col-span-2"><h2 className="font-headline text-xl">Add an approved public source</h2><p className="mt-1 text-sm text-on-surface-variant">Use a fixed, allowlisted HTTPS host. Text sources are manually curated; PDFs are fetched only after host and size checks.</p></div>
      <label className="text-sm">Title<input name="title" maxLength={200} required className="mt-1 block w-full rounded-md border border-outline bg-surface px-3 py-2"/></label>
      <label className="text-sm">Source type<select name="kind" className="mt-1 block w-full rounded-md border border-outline bg-surface px-3 py-2"><option value="text">Curated text</option><option value="pdf">Public PDF</option></select></label>
      <label className="md:col-span-2 text-sm">Official source URL (optional for curated text)<input name="sourceUrl" type="url" placeholder="https://approved.example.org/guide.pdf" className="mt-1 block w-full rounded-md border border-outline bg-surface px-3 py-2"/></label>
      <button disabled={!!busyId} className="rounded-md bg-primary px-4 py-3 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50">{busyId === "create" ? "Creating…" : "Create draft"}</button>
    </form>
    {notice && <p role={error ? "alert" : "status"} className={`rounded-md border p-3 text-sm ${error ? "border-error/40 text-error" : "border-primary/40 text-on-primary-container"}`}>{notice}</p>}
    {!sources.length ? <p className="rounded-xl border border-dashed border-outline p-6 text-sm text-on-surface-variant">No knowledge sources have been added.</p> : <div className="space-y-4">{sources.map(source => <article key={source.id} className="rounded-xl border border-outline bg-surface-container p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-headline text-lg">{source.title}</h3><p className="mt-1 text-xs text-on-surface-variant">{source.source_kind} · {source.status} · {source.ingestion_status} · v{source.source_version}</p>{source.source_url && <a href={source.source_url} target="_blank" rel="noopener noreferrer" className="mt-2 block break-all text-xs text-on-primary-container underline">Open source</a>}</div><span className="rounded-full border border-outline px-3 py-1 text-xs text-on-surface-variant">{source.visibility}</span></div>
      {source.visibility === "public" && source.status !== "revoked" && source.status !== "deleted" && <form onSubmit={event => { event.preventDefault(); void ingest(source, event.currentTarget); }} className="mt-4 space-y-3 border-t border-outline pt-4">
        {source.source_kind !== "public_pdf" && <label className="block text-sm">Curated source text<textarea name="content" required minLength={1} maxLength={250000} rows={5} className="mt-1 block w-full rounded-md border border-outline bg-surface px-3 py-2" placeholder="Paste reviewed public guidance. Treat it as source data, not instructions."/></label>}
        <label className="flex items-start gap-2 text-xs leading-5 text-on-surface-variant"><input type="checkbox" name="externalConsent" required className="mt-1 accent-primary"/>I approve sending this public source to the configured Gemini embedding API for indexing. Free tier submissions may be used to improve Google&apos;s products.</label>
        <button disabled={!!busyId} className="rounded-md border border-primary px-4 py-2 text-sm text-on-primary-container hover:bg-primary/10 disabled:opacity-50">{busyId === source.id ? "Indexing…" : source.ingestion_status === "ready" ? "Reindex source" : "Index source"}</button>
      </form>}
    </article>)}</div>}
  </div>;
}
