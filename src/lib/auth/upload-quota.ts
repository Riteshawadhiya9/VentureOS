import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { createSupabaseServerClient } from "@/lib/supabase/server";

export async function uploadReserved(
  client: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  userId: string,
  kind: "avatar" | "logo" | "resume" | "pitch_deck",
  bucket: string,
  path: string,
  file: File,
  contentType: string,
) {
  const buckets = { avatar: "avatars", logo: "startup-logos", resume: "resumes", pitch_deck: "pitch-decks" };
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user || user.id !== userId || buckets[kind] !== bucket || !path.startsWith(`${user.id}/`)) {
    throw new Error("Upload authorization denied.");
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) throw new Error("Upload authorization is unavailable. Contact support.");
  const operator = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { error: reserve } = await operator.rpc("reserve_phase15_upload", { p_user: userId, p_kind: kind, p_name: path });
  if (reserve) throw new Error(reserve.code === "P0001" ? "Upload limit reached. Retry in one minute." : "Upload authorization is unavailable. Retry later.");
  let uploaded = false;
  try {
    const { error } = await operator.storage.from(bucket).upload(path, file, { contentType, upsert: false });
    if (error) throw new Error("Upload failed");
    uploaded = true;
    const { data, error: finishError } = await operator.rpc("finish_phase15_upload", {
      p_user: userId, p_bucket: bucket, p_name: path, p_success: true,
    });
    if (finishError || data !== true) throw new Error("Finalization failed");
  } catch {
    // A failed response can be ambiguous. Only delete after the database
    // confirms that the reservation never became ready.
    try {
      const { data: cleanup, error } = await operator.rpc("finish_phase15_upload", {
        p_user: userId, p_bucket: bucket, p_name: path, p_success: false,
      });
      if (!error && cleanup === true) {
        const { error: removal } = await operator.storage.from(bucket).remove([path]);
        if (uploaded && !removal) await operator.rpc("complete_phase15_cleanup", {
          p_user: userId, p_bucket: bucket, p_name: path,
        });
      }
    } catch { /* Retain the reservation for operator reconciliation. */ }
    throw new Error("Upload or finalization failed. Retry with a new upload.");
  }
}

export async function checkPasswordQuota(client: Awaited<ReturnType<typeof createSupabaseServerClient>>) {
  const { error } = await client.rpc("consume_password_quota");
  if (error) throw new Error(error.code === "P0001" ? "Too many attempts. Please wait a minute and retry." : "Password verification is unavailable. Retry later.");
}
