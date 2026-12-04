"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Result } from "@/lib/profile/validation";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function requestDeckAccess(startupId: string, _previous: Result, _form: FormData): Promise<Result> {
  void _previous; void _form;
  if (!uuid.test(startupId)) return { ok: false, message: "Invalid startup." };
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) return { ok: false, message: "Sign in to request deck access." };
  const { data: profile, error: profileError } = await client.from("profiles").select("role,onboarding_status").eq("user_id", user.id).maybeSingle();
  if (profileError || profile?.role !== "investor" || profile.onboarding_status !== "complete") return { ok: false, message: "Complete Investor onboarding to request deck access." };
  const { data: startup, error: startupError } = await client.from("startups").select("slug").eq("id", startupId).eq("status", "published").maybeSingle();
  if (startupError || !startup) return { ok: false, message: "This startup is unavailable." };
  const { data: status, error } = await client.rpc("request_pitch_deck_access", { p_startup_id: startupId });
  if (error) return { ok: false, message: "Deck access could not be requested. Refresh and try again." };
  revalidatePath(`/startups/${startup.slug}`);
  return { ok: true, message: status === "approved" ? "You already have active access." : "Pitch deck access request sent." };
}
