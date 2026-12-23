"use server";
import { checkPasswordQuota, uploadReserved } from "@/lib/auth/upload-quota";
import { persistDetails } from "@/lib/profile/persist";
import { googleAvatarUrl } from "@/lib/profile/photo";
import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";
import { avatarType, listField, numberField, textField, type Result } from "@/lib/profile/validation";

async function context() {
  const client = await createSupabaseServerClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) throw new Error("Your session expired. Sign in again.");
  const { data: profile } = await client.from("profiles").select("user_id,role,name,bio,location,avatar_path,onboarding_status").eq("user_id", user.id).single();
  if (!profile || profile.onboarding_status !== "complete") throw new Error("Complete onboarding before editing settings.");
  return { client, user, profile };
}
async function run(work: () => Promise<string>): Promise<Result> {
  try { const message = await work(); revalidatePath("/settings"); revalidatePath("/dashboard", "layout"); return { ok: true, message }; }
  catch (error) { return { ok: false, message: error instanceof Error ? error.message : "Unable to save. Please retry." }; }
}
export async function saveProfile(_: Result, data: FormData) {
  return run(async () => {
    const { client, user } = await context();
    const patch = { name: textField(data,"name",160,true), bio: textField(data,"bio",2000), location: textField(data,"location",120) };
    const { data: rows, error } = await client.from("profiles").update(patch).eq("user_id",user.id).select("user_id");
    if (error || !rows?.length) throw new Error("Profile could not be saved. Please retry.");
    return "Personal information saved.";
  });
}
export async function saveRoleProfile(_: Result, data: FormData) {
  return run(async () => {
    const { client, user, profile } = await context();
    let error;
    if (profile.role === "investor") {
      const check_min = numberField(data,"check_min",99999999999999.99), check_max = numberField(data,"check_max",99999999999999.99);
      if (check_max !== null && check_max < (check_min ?? 0)) throw new Error("Maximum check must be at least the minimum.");
      ({ error } = await persistDetails(client,"investor_profiles",user.id,{ thesis:textField(data,"thesis",2000), stages:listField(data,"stages"), sectors:listField(data,"sectors"), geography:listField(data,"geography"), check_min,check_max }));
    } else if (profile.role === "mentor") {
      ({ error } = await persistDetails(client,"mentor_profiles",user.id,{ headline:textField(data,"headline",160), expertise:listField(data,"expertise"), hourly_rate:numberField(data,"hourly_rate",9999999999.99) }));
    } else if (profile.role === "talent") {
      ({ error } = await persistDetails(client,"talent_profiles",user.id,{ skills:listField(data,"skills"), experience_years:numberField(data,"experience_years",80,true) }));
    } else throw new Error("This account has no additional profile fields.");
    if (error) throw new Error("Role details could not be saved. Please retry.");
    return "Professional details saved.";
  });
}
export async function saveAvatar(_: Result, data: FormData) {
  return run(async () => {
    const { client, user, profile } = await context();
    let path: string | null = null;
    if (data.get("remove") !== "true") {
      const file = data.get("avatar");
      if (!(file instanceof File)) throw new Error("Choose an image.");
      const type = await avatarType(file);
      path = `${user.id}/${crypto.randomUUID()}.${type}`;
      await uploadReserved(client,user.id,"avatar","avatars",path,file,`image/${type}`);
    }
    let update = client.from("profiles").update({ avatar_path:path }).eq("user_id",user.id);
    update = profile.avatar_path === null ? update.is("avatar_path",null) : update.eq("avatar_path",profile.avatar_path);
    const { data: rows, error } = await update.select("user_id");
    if (error || !rows?.length) {
      // A network error can arrive after the update committed. Never delete a
      // possibly referenced object without checking the current profile first.
      const { data: current, error: readError } = await client.from("profiles").select("avatar_path").eq("user_id",user.id).single();
      if (readError || !current) throw new Error("Photo status is uncertain. Refresh before retrying.");
      if (current.avatar_path !== path) {
        if (path) await client.storage.from("avatars").remove([path]);
        throw new Error("Photo was not saved. Refresh and retry.");
      }
    }
    if (profile.avatar_path?.startsWith(`${user.id}/`)) {
      const { data: removed, error: cleanup } = await client.storage.from("avatars").remove([profile.avatar_path]);
      revalidatePath("/", "layout");
      if (cleanup || !removed?.length) return "Photo updated, but previous image cleanup failed. Contact support.";
    }
    revalidatePath("/", "layout");
    return path ? "Profile photo updated." : "Profile photo removed.";
  });
}
export async function useGoogleAvatar(): Promise<Result> {
  try {
    const { user } = await context();
    const identity = user.identities?.find(item => item.provider === "google");
    const url = googleAvatarUrl(identity?.identity_data?.picture);
    if (!url) throw new Error("No Google profile photo is available.");
    const response = await fetch(url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000) });
    const type = response.headers.get("content-type")?.split(";")[0] ?? "";
    if (!response.ok || !["image/png", "image/jpeg", "image/webp"].includes(type) || !response.body) throw new Error("Google photo is unavailable.");
    const reader = response.body.getReader();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 1024 * 1024) throw new Error("Google photo is too large.");
        chunks.push(new Uint8Array(value));
      }
    } finally { await reader.cancel().catch(() => {}); }
    const file = new File(chunks, "google-photo", { type });
    await avatarType(file);
    const data = new FormData();
    data.set("avatar", file);
    return await saveAvatar({ ok: false, message: "" }, data);
  } catch {
    // Never return provider URLs or response details.
    return { ok: false, message: "Google photo could not be imported. Choose a local photo instead." };
  }
}
export async function changePassword(_: Result, data: FormData) {
  return run(async () => {
    const { client, user } = await context();
    await checkPasswordQuota(client);
    const current = data.get("current_password"), password = data.get("password"), confirm = data.get("confirm_password");
    if (typeof current !== "string" || !current || current.length > 128 || typeof password !== "string" || password.length < 12 || password.length > 128 || password !== confirm || current === password) throw new Error("Provide your current password and a different, matching new password of 12–128 characters.");
    if (!user.email) throw new Error("Password authentication is unavailable for this account.");
    // Isolated session: a failed reauthentication never overwrites browser cookies.
    const isolated = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{ auth:{ persistSession:false,autoRefreshToken:false,detectSessionInUrl:false } });
    const { data: auth, error } = await isolated.auth.signInWithPassword({ email:user.email,password:current });
    if (error || auth.user?.id !== user.id) throw new Error("Current password could not be verified. The password was not changed. Please retry later if rate limited.");
    try {
      // Update with the cookie-backed session so a successful password change
      // refreshes this browser's session rather than an isolated server session.
      const { error: update } = await client.auth.updateUser({ password });
      if (update) throw new Error("Password could not be changed. Check password requirements and retry.");
    } finally { await isolated.auth.signOut({ scope:"local" }); }
    return "Password changed successfully.";
  });
}


