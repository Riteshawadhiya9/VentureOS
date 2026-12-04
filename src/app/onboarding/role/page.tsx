import { redirect } from "next/navigation";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AUTH_ROLES, destination } from "@/lib/auth/routing";

async function chooseRole(formData: FormData) {
  "use server";
  const role = formData.get("role");
  if (typeof role !== "string" || !AUTH_ROLES.includes(role as (typeof AUTH_ROLES)[number])) redirect("/onboarding/role?error=role");
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) redirect("/sign-in");
  const { data: profile } = await client.from("profiles").select("role,onboarding_status").eq("user_id",user.id).maybeSingle();
  if (!profile) redirect("/onboarding/role?error=profile");
  if (profile.role === "admin" || profile.onboarding_status === "complete") redirect(destination(profile));
  const { error } = await client.from("profiles").update({ role: role as (typeof AUTH_ROLES)[number] }).eq("user_id",user.id);
  if (error) redirect("/onboarding/role?error=save");
  redirect("/onboarding/profile");
}

export default async function Page({ searchParams }: { searchParams: Promise<{error?: string}> }) {
  const params = await searchParams;
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/sign-in");
  const { data: profile } = await client.from("profiles").select("role,onboarding_status").eq("user_id", user.id).maybeSingle();
  if (profile?.onboarding_status === "complete" || profile?.role === "admin") redirect(destination(profile));
  return <AuthShell title="How will you use VentureOS?" description="Choose your primary role. You can complete your profile next."><form action={chooseRole} className="space-y-5">{params.error && <p role="alert" className="rounded border border-red-500/40 p-3 text-red-200">We could not save your role. Please try again.</p>}<div className="grid gap-3 sm:grid-cols-2">{AUTH_ROLES.map(role => <label key={role} className="cursor-pointer rounded-lg border border-outline bg-surface-container p-5 has-[:checked]:border-primary has-[:checked]:bg-surface-container-high"><input type="radio" name="role" value={role} required className="mr-3 accent-primary" /><span className="font-headline text-lg capitalize">{role}</span></label>)}</div><button className="w-full rounded bg-primary px-5 py-3 font-semibold text-on-primary">Continue</button><p className="text-center text-sm text-on-surface-variant">Already selected? <Link href="/onboarding/profile" className="text-accent">Complete profile</Link></p></form></AuthShell>;
}

