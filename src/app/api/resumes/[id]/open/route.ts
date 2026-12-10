import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = () => new NextResponse("Resume unavailable.", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!uuid.test(id)) return denied();
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) return denied();
  const { data: profile } = await client.from("profiles").select("role,onboarding_status").eq("user_id", user.id).maybeSingle();
  if (profile?.onboarding_status !== "complete") return denied();
  const { data: resume, error } = await client.from("documents").select("id,owner_id,storage_key").eq("id", id).eq("kind", "resume").eq("status", "active").maybeSingle();
  if (error || !resume) return denied();
  if (resume.owner_id === user.id) {
    if (profile.role !== "talent") return denied();
  } else {
    if (profile.role !== "founder") return denied();
    const { data: applications, error: accessError } = await client.from("applications").select("id,jobs!inner(startups!inner(owner_id))").eq("resume_document_id", id).eq("jobs.startups.owner_id", user.id).neq("status", "withdrawn").limit(1);
    if (accessError || !applications?.length) return denied();
  }
  const { data: signed, error: signError } = await client.storage.from("resumes").createSignedUrl(resume.storage_key, 60);
  if (signError || !signed?.signedUrl) return denied();
  return NextResponse.redirect(signed.signedUrl, { status: 302, headers: { "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" } });
}
