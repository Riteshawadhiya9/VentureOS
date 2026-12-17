import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import PrivateSourceManager from "@/components/copilot/private-source-manager";

export const dynamic = "force-dynamic";

export default async function CopilotSourcesPage() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) redirect("/sign-in?next=%2Fcopilot%2Fsources");
  const { data: profile } = await client.from("profiles").select("role,onboarding_status").eq("user_id", user.id).maybeSingle();
  if (profile?.onboarding_status !== "complete") redirect("/onboarding/profile");
  const allowedKind = profile.role === "founder" ? "pitch_deck" : profile.role === "talent" ? "resume" : null;
  const { data: documents, error: documentError } = allowedKind
    ? await client.from("documents").select("id,kind,created_at").eq("owner_id", user.id).eq("kind", allowedKind).eq("status", "active").order("created_at", { ascending: false }).limit(50)
    : { data: [], error: null };
  const { data: sources, error: sourceError } = await client.from("knowledge_sources").select("id,title,document_id,status,ingestion_status,source_version,external_processing_approved_at,external_processing_approved_by")
    .eq("owner_id", user.id).eq("source_kind", "private_document").order("updated_at", { ascending: false }).limit(50);
  return <main className="min-h-screen bg-surface px-4 py-8 font-body text-on-surface md:px-6 lg:px-8"><div className="mx-auto max-w-5xl space-y-7">
    <header><Link href="/copilot" className="text-sm text-on-primary-container hover:underline">← Venture Copilot</Link><h1 className="mt-3 font-headline text-3xl">Private source controls</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-on-surface-variant">Only your active pitch decks or resume can be indexed. You must explicitly approve external embedding. Revoking a source removes its indexed chunks and makes prior citations unavailable.</p></header>
    {(documentError || sourceError) ? <p role="alert" className="rounded-xl border border-error/40 bg-surface-container p-5 text-error">Private source settings are unavailable.</p> : <PrivateSourceManager documents={documents ?? []} sources={sources ?? []}/>}
  </div></main>;
}
