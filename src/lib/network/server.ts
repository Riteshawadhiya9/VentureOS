import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { DashboardRole } from "@/lib/dashboard/types";

export async function networkWorkspace(next: "/connections"|"/saved") {
  const client = await createSupabaseServerClient();
  const {data:{user}} = await client.auth.getUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  const {data:profile,error} = await client.from("profiles").select("role,name,avatar_path,onboarding_status").eq("user_id",user.id).maybeSingle();
  if (error) throw new Error("Unable to load your account.");
  if (!profile || profile.onboarding_status !== "complete") redirect("/onboarding/role");
  if (!(["founder","investor","mentor","talent"] as string[]).includes(profile.role)) redirect("/admin");
  const avatarUrl = profile.avatar_path?.startsWith(`${user.id}/`) ? client.storage.from("avatars").getPublicUrl(profile.avatar_path).data.publicUrl : null;
  return {client,user,role:profile.role as DashboardRole,name:profile.name,avatarUrl};
}
