import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function completeProfile(formData: FormData) {
  "use server";
  const name = String(formData.get("name") || "").trim();
  if (name.length < 2 || name.length > 160) redirect("/onboarding/profile?error=name");
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) redirect("/sign-in");
  const { data: existing } = await client.from("profiles").select("onboarding_status").eq("user_id",user.id).maybeSingle();
  if (!existing) redirect("/onboarding/role?error=profile");
  if (existing.onboarding_status === "complete") redirect("/auth/continue");
  const { error } = await client.from("profiles").update({ name, onboarding_status: "complete" }).eq("user_id",user.id);
  if (error) redirect("/onboarding/profile?error=save");
  redirect("/auth/continue");
}

export default async function Page({ searchParams }: { searchParams: Promise<{error?: string}> }) {
  const params = await searchParams;
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/sign-in");
  const { data: profile } = await client.from("profiles").select("name,role,onboarding_status").eq("user_id",user.id).maybeSingle();
  if (profile?.onboarding_status === "complete") redirect("/auth/continue");
  return <AuthShell title="Complete your profile" description="Add your name to finish your VentureOS account setup." back="/onboarding/role"><form action={completeProfile} className="space-y-5">{params.error && <p role="alert" className="rounded border border-red-500/40 p-3 text-red-200">Please check your name and try again.</p>}<p className="text-sm capitalize text-accent">Primary role: {profile?.role || "talent"}</p><label className="block text-sm font-medium">Full name<input name="name" defaultValue={profile?.name || user.user_metadata.name || ""} required minLength={2} maxLength={160} className="mt-2 w-full rounded border border-outline bg-surface-container-low px-4 py-3 text-on-surface" /></label><button className="w-full rounded bg-primary px-5 py-3 font-semibold text-on-primary">Complete setup</button></form></AuthShell>;
}

