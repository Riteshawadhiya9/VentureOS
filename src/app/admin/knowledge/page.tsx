import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasAdminAccess } from "@/lib/auth/admin";
import KnowledgeManager from "@/components/copilot/knowledge-manager";

export const dynamic = "force-dynamic";

export default async function KnowledgePage() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) redirect("/sign-in?next=%2Fadmin%2Fknowledge");
  const { data: profile } = await client.from("profiles").select("role").eq("user_id", user.id).maybeSingle();
  if (profile?.role !== "admin") redirect("/dashboard");
  if (!await hasAdminAccess(client)) redirect("/mfa");
  const { data, error } = await client.from("knowledge_sources").select("id,title,source_kind,visibility,source_url,status,ingestion_status,source_version,updated_at")
    .order("updated_at", { ascending: false }).limit(100);
  return <main className="min-h-screen bg-surface px-4 py-8 font-body text-on-surface md:px-6 lg:px-8"><div className="mx-auto max-w-6xl space-y-8">
    <header><Link href="/admin" className="text-sm text-on-primary-container hover:underline">← Admin console</Link><h1 className="mt-3 font-headline text-3xl">Knowledge sources</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-on-surface-variant">Curate public platform guidance and approved documents. Private source content is never visible to Admin unless the source owner has authorized it and existing document access permits it.</p></header>
    {error ? <p role="alert" className="rounded-xl border border-error/40 bg-surface-container p-5 text-error">Knowledge sources are unavailable. The local Phase 16 migration has not been applied.</p> : <KnowledgeManager sources={data ?? []}/>}
    <p className="text-xs leading-5 text-on-surface-variant">Admin operations require the existing AAL2 and operator-approved MFA gate. PDF downloads are restricted to configured HTTPS host allowlists, do not follow redirects, and have bounded bytes/pages/text.</p>
  </div></main>;
}
