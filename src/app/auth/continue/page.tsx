import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { destination } from "@/lib/auth/routing";
export default async function Page() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/sign-in");
  if (!user.email_confirmed_at) redirect(`/verify-email?email=${encodeURIComponent(user.email || "")}`);
  const { data: profile } = await client.from("profiles").select("role,onboarding_status").eq("user_id",user.id).maybeSingle();
  redirect(destination(profile));
}
