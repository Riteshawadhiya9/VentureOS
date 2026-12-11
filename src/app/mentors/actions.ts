"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Result } from "@/lib/profile/validation";

const actions = ["create_slot", "hide_slot", "request", "accept", "decline", "cancel", "complete"];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function manageMentorship(_: Result, form: FormData): Promise<Result> {
  const action = String(form.get("action") ?? "");
  const id = String(form.get("id") ?? "");
  if (!actions.includes(action) || (action !== "create_slot" && !uuid.test(id))) return { ok: false, message: "Invalid session request." };
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) return { ok: false, message: "Please sign in with a verified account." };
  const { data: profile } = await client.from("profiles").select("role,onboarding_status").eq("user_id", user.id).maybeSingle();
  if (profile?.onboarding_status !== "complete") return { ok: false, message: "Complete your profile first." };
  if (["create_slot", "hide_slot", "accept", "decline", "complete"].includes(action) && profile.role !== "mentor") return { ok: false, message: "This action requires a Mentor account." };
  if (action === "request" && profile.role === "mentor") return { ok: false, message: "Mentors cannot request their own mentorship service." };
  const note = String(form.get("note") ?? "").trim();
  if (note.length > 3000) return { ok: false, message: "Keep your session note under 3,000 characters." };
  const args: { p_action: string; p_id?: string; p_start?: string; p_end?: string; p_note?: string } = { p_action: action, ...(id ? { p_id: id } : {}), p_note: note };
  if (action === "create_slot") {
    const start = String(form.get("starts_at") ?? "");
    const end = String(form.get("ends_at") ?? "");
    if (![start, end].every(value => /(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value))) || Date.parse(start) <= Date.now() || Date.parse(end) <= Date.parse(start) || Date.parse(end) - Date.parse(start) > 8 * 3600000) return { ok: false, message: "Choose a future session lasting up to eight hours, with an explicit time zone." };
    args.p_start = new Date(start).toISOString(); args.p_end = new Date(end).toISOString();
  }
  const { error } = await client.rpc("manage_mentorship", args);
  if (error) return { ok: false, message: error.code === "23505" || error.code === "23P01" ? "This time is already reserved. Choose another slot." : "The session could not be updated. Refresh to check its current availability and try again." };
  for (const path of ["/mentors", "/bookings", "/dashboard/mentor", "/dashboard/founder", "/dashboard/investor", "/dashboard/talent"]) revalidatePath(path);
  return { ok: true, message: "Session updated successfully." };
}
