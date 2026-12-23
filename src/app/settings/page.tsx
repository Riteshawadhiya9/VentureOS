import { redirect } from "next/navigation";
import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { SettingsForms } from "@/components/settings/settings-forms";
import { googleAvatarUrl, ownedAvatarPath } from "@/lib/profile/photo";
import { AUTH_ROLES } from "@/lib/auth/routing";
export default async function SettingsPage() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/sign-in?next=%2Fsettings");
  const { data: profile, error } = await client.from("profiles").select("user_id,role,name,bio,location,avatar_path,onboarding_status").eq("user_id",user.id).single();
  if (error || !profile) throw new Error("Unable to load your profile. Please retry.");
  if (profile.onboarding_status !== "complete") redirect("/onboarding/profile");
  const details: Record<string,string|number|null> = {};
  const table = profile.role === "investor" ? "investor_profiles" : profile.role === "mentor" ? "mentor_profiles" : profile.role === "talent" ? "talent_profiles" : null;
  if (table) {
    const { data, error: roleError } = await client.from(table).select("*").eq("user_id",user.id).maybeSingle();
    if (roleError) throw new Error("Unable to load professional details. Please retry.");
    if (data) for (const [key,value] of Object.entries(data)) {
      if (Array.isArray(value)) details[key] = value.join(", ");
      else if (typeof value === "string" || typeof value === "number" || value === null) details[key] = value;
    }
  }
  const avatarPath = ownedAvatarPath(user.id, profile.avatar_path);
  const avatarUrl = avatarPath ? client.storage.from("avatars").getPublicUrl(avatarPath).data.publicUrl : null;
  const canUseGoogle = Boolean(googleAvatarUrl(user.identities?.find(item => item.provider === "google")?.identity_data?.picture));
  const content = <><p className="mb-4"><Link href="/mfa" className="text-on-primary-container underline">Authenticator security</Link></p><SettingsForms values={{name:profile.name,bio:profile.bio,location:profile.location,role:profile.role,email:user.email ?? "",avatarUrl,canUseGoogle,details}}/></>;
  if (profile.role === "admin") return <main className="min-h-screen bg-surface p-6 text-on-surface"><Link href="/admin">Back to admin</Link>{content}</main>;
  if (!AUTH_ROLES.includes(profile.role as typeof AUTH_ROLES[number])) return <main className="p-8">You do not have permission to access these settings.</main>;
  return <DashboardShell role={profile.role as typeof AUTH_ROLES[number]} name={profile.name} avatarUrl={avatarUrl}>{content}</DashboardShell>;
}
