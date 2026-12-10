import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function talentContext() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/sign-in?next=%2Fdashboard%2Ftalent");
  const { data: profile, error } = await client.from("profiles").select("name,role,onboarding_status,avatar_path").eq("user_id", user.id).single();
  if (error || !profile) throw new Error("Unable to load your profile.");
  if (profile.role !== "talent" || profile.onboarding_status !== "complete") redirect(`/dashboard/${profile.role}`);
  const avatarUrl = profile.avatar_path?.startsWith(`${user.id}/`) ? client.storage.from("avatars").getPublicUrl(profile.avatar_path).data.publicUrl : null;
  return { client, user, profile, avatarUrl };
}
