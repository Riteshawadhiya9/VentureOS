import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { MfaForm } from "@/components/auth/mfa-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasAdminAccess } from "@/lib/auth/admin";

export const dynamic = "force-dynamic";
export default async function MfaPage() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) redirect("/sign-in");
  const { data: profile } = await client.from("profiles").select("role").eq("user_id", user.id).maybeSingle();
  const admin = profile?.role === "admin";
  if (admin && await hasAdminAccess(client)) redirect("/admin");
  return <AuthShell title="Authenticator security" description="Set up or verify your authenticator app. Keep the setup secret private.">
    <MfaForm admin={admin} />
  </AuthShell>;
}
