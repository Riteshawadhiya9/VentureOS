import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { DeckDecision, DeckRemove, DeckUpload } from "@/components/pitch-decks/deck-controls";
import { founderContext } from "@/lib/startups/server";

export const dynamic = "force-dynamic";

function displayName(path: string) {
  const name = path.split("/").pop() ?? "Pitch deck.pdf";
  return name.replace(/^[0-9a-f]{8}-[0-9a-f-]{27}-/, "").replace(/-/g, " ");
}

export default async function PitchDeckManager({ searchParams }: { searchParams: Promise<{ startup?: string }> }) {
  const { client, user, profile, avatarUrl } = await founderContext();
  const { startup: requested } = await searchParams;
  const { data: startups, error: startupError } = await client.from("startups").select("id,name,status").eq("owner_id", user.id).order("created_at", { ascending: false });
  const selected = requested ? startups?.find(item => item.id === requested) : startups?.[0];
  if (requested && !selected && !startupError) notFound();
  const decksResult = selected ? await client.from("documents").select("id,storage_key,size_bytes,status,created_at,updated_at").eq("owner_id", user.id).eq("startup_id", selected.id).eq("kind", "pitch_deck").order("created_at", { ascending: false }) : null;
  const decks = decksResult?.data ?? [];
  const active = decks.find(item => item.status === "active") ?? null;
  const accessResult = active ? await client.from("document_access").select("document_id,requester_id,status,expires_at,updated_at").eq("document_id", active.id).order("updated_at", { ascending: false }) : null;
  const requesterIds = [...new Set((accessResult?.data ?? []).map(item => item.requester_id))];
  const namesResult = requesterIds.length ? await client.from("profiles").select("user_id,name").in("user_id", requesterIds) : null;
  const names = new Map((namesResult?.data ?? []).map(item => [item.user_id, item.name]));
  const error = startupError || decksResult?.error || accessResult?.error || namesResult?.error;
  const requests = accessResult?.data ?? [];
  const pending = requests.filter(item => item.status === "pending").length;

  return <DashboardShell role="founder" name={profile.name} avatarUrl={avatarUrl}>
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs uppercase tracking-widest text-on-primary-container">Founder workspace</p><h1 className="mt-2 font-headline text-3xl font-semibold">Pitch Deck &amp; Data Room</h1><p className="mt-2 text-sm text-on-surface-variant">Manage private PDF decks and approve each Investor who may view one.</p></div>{selected && <a href="#upload-deck" className="rounded bg-primary px-4 py-2 text-sm font-semibold text-on-primary">Upload Deck</a>}</header>
      {startupError ? <p role="alert" className="rounded border border-outline bg-surface-container p-5 text-error">Your startup records could not be loaded. Refresh to retry.</p> : !startups?.length ? <div className="rounded-lg border border-outline bg-surface-container p-6"><p className="text-on-surface-variant">Create a startup before uploading its private deck.</p><Link href="/dashboard/startups/new" className="mt-3 inline-block text-on-primary-container underline">Create startup</Link></div> : <>
        <nav aria-label="Choose startup" className="flex flex-wrap gap-2">{startups.map(item => <Link key={item.id} href={`/dashboard/pitch-decks?startup=${item.id}`} aria-current={item.id === selected?.id ? "page" : undefined} className={`rounded border px-3 py-2 text-sm ${item.id === selected?.id ? "border-primary bg-primary-container text-on-primary-container" : "border-outline text-on-surface-variant hover:text-on-surface"}`}>{item.name}</Link>)}</nav>
        {error ? <p role="alert" className="rounded border border-outline bg-surface-container p-5 text-error">Deck records could not be loaded. Refresh to retry.</p> : selected && <>
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="space-y-5 rounded-lg border border-outline bg-surface-container p-5 md:p-6 lg:col-span-7"><div><h2 className="font-headline text-xl">{active ? displayName(active.storage_key) : "No active deck"}</h2><p className="mt-1 text-sm text-on-surface-variant">{active ? `${(active.size_bytes / 1024 / 1024).toFixed(2)} MB · Updated ${new Date(active.updated_at).toLocaleDateString("en-GB", { timeZone: "UTC" })}` : "Upload a PDF to start a private data room for this startup."}</p></div><div className="flex min-h-44 flex-col items-center justify-center rounded-lg border border-outline bg-surface-container-low p-6 text-center"><span aria-hidden="true" className="text-5xl text-on-primary-container">▤</span><p className="mt-3 text-sm text-on-surface-variant">{active ? "Private PDF · approval required for Investors" : "No preview available"}</p>{active && <a href={`/api/pitch-decks/${active.id}/open`} target="_blank" rel="noopener noreferrer" className="mt-4 rounded border border-outline px-4 py-2 text-sm hover:border-primary">Full Preview</a>}</div><div id="upload-deck"><DeckUpload startupId={selected.id} replaceId={active?.id ?? null} /></div></section>
            <section className="rounded-lg border border-outline bg-surface-container p-5 md:p-6 lg:col-span-5"><div className="flex items-center justify-between gap-3"><h2 className="font-headline text-xl">Access Requests</h2><span className="rounded-full bg-accent-container px-3 py-1 font-mono text-xs text-on-accent-container">{pending} Pending</span></div>{!active ? <p className="mt-5 text-sm text-on-surface-variant">Upload a deck to receive Investor requests.</p> : !requests.length ? <p className="mt-5 text-sm text-on-surface-variant">No Investor requests for this deck yet.</p> : <div className="mt-5 space-y-3">{requests.map(item => <article key={item.requester_id} className="rounded-md border border-outline bg-surface-container-low p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-medium">{names.get(item.requester_id) || "Investor"}</h3><span className="rounded-full border border-outline px-2.5 py-1 text-xs capitalize text-on-surface-variant">{item.status}</span></div>{item.status === "approved" && item.expires_at && <p className="mt-2 text-xs text-on-surface-variant">Expires {new Date(item.expires_at).toLocaleDateString("en-GB", { timeZone: "UTC" })}</p>}<div className="mt-4 flex flex-wrap gap-2">{item.status === "pending" && <><DeckDecision documentId={active.id} requesterId={item.requester_id} decision="approved" /><DeckDecision documentId={active.id} requesterId={item.requester_id} decision="denied" /></>}{item.status === "approved" && <DeckDecision documentId={active.id} requesterId={item.requester_id} decision="revoked" />}</div></article>)}</div>}</section>
          </div>
          <section className="rounded-lg border border-outline bg-surface-container p-5 md:p-6"><h2 className="font-headline text-xl">Data Room Documents</h2><p className="mt-1 text-sm text-on-surface-variant">Private PDF versions for {selected.name}. Previous grants do not carry over to replacement decks.</p>{!decks.length ? <p className="mt-5 text-sm text-on-surface-variant">No deck versions yet.</p> : <div className="mt-5 space-y-3">{decks.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 rounded border border-outline p-4"><div><p className="font-medium">{displayName(item.storage_key)}</p><p className="mt-1 text-xs text-on-surface-variant">{(item.size_bytes / 1024 / 1024).toFixed(2)} MB · {new Date(item.created_at).toLocaleDateString("en-GB", { timeZone: "UTC" })} · <span className="capitalize">{item.status}</span></p></div><div className="flex flex-wrap items-center gap-3">{item.status === "active" && <a href={`/api/pitch-decks/${item.id}/open`} target="_blank" rel="noopener noreferrer" className="text-sm text-on-primary-container underline">View PDF</a>}<DeckRemove documentId={item.id} retry={item.status === "revoked"} /></div></div>)}</div>}</section>
        </>}
      </>}
    </div>
  </DashboardShell>;
}
