import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function founderContext() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/sign-in?next=%2Fdashboard%2Fstartups");
  const { data: profile, error } = await client.from("profiles").select("name,role,onboarding_status,avatar_path").eq("user_id",user.id).single();
  if (error || !profile) throw new Error("Unable to load your profile.");
  if (profile.role !== "founder" || profile.onboarding_status !== "complete") redirect(`/dashboard/${profile.role}`);
  const avatarUrl = profile.avatar_path?.startsWith(`${user.id}/`) ? client.storage.from("avatars").getPublicUrl(profile.avatar_path).data.publicUrl : null;
  return { client, user, profile, avatarUrl };
}

export async function logoUrl(client: Awaited<ReturnType<typeof createSupabaseServerClient>>, path: string | null) {
  if (!path) return null;
  const { data, error } = await client.storage.from("startup-logos").createSignedUrl(path, 300);
  return error ? null : data.signedUrl;
}
