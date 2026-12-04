import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = () => new NextResponse("Deck unavailable.", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!uuid.test(id)) return denied();
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) return denied();
  const { data: profile, error: profileError } = await client.from("profiles").select("role,onboarding_status").eq("user_id", user.id).maybeSingle();
  if (profileError || profile?.onboarding_status !== "complete") return denied();
  const { data: deck, error } = await client.from("documents").select("id,owner_id,startup_id,storage_key,status,kind").eq("id", id).eq("kind", "pitch_deck").eq("status", "active").maybeSingle();
  if (error || !deck?.startup_id) return denied();
  if (deck.owner_id === user.id) {
    if (profile.role !== "founder") return denied();
    const { data: startup } = await client.from("startups").select("id").eq("id", deck.startup_id).eq("owner_id", user.id).maybeSingle();
    if (!startup) return denied();
  } else {
    if (profile.role !== "investor") return denied();
    const [{ data: startup }, { data: grant }] = await Promise.all([
      client.from("startups").select("id").eq("id", deck.startup_id).eq("status", "published").maybeSingle(),
      client.from("document_access").select("status,expires_at").eq("document_id", id).eq("requester_id", user.id).maybeSingle(),
    ]);
    if (!startup || grant?.status !== "approved" || !grant.expires_at || new Date(grant.expires_at).getTime() <= Date.now()) return denied();
  }
  const { data: signed, error: signError } = await client.storage.from("pitch-decks").createSignedUrl(deck.storage_key, 60);
  if (signError || !signed?.signedUrl) return denied();
  return NextResponse.redirect(signed.signedUrl, { status: 302, headers: { "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" } });
}
