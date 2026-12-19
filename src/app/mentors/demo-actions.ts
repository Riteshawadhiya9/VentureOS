"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { demoBookingConfigured } from "@/lib/mentorship/demo";
import type { Result } from "@/lib/profile/validation";

export async function manageDemoBooking(_: Result, form: FormData): Promise<Result> {
  const action = String(form.get("action") ?? "");
  const id = String(form.get("id") ?? "");
  if (!demoBookingConfigured() || !["request","cancel","accept","decline","complete"].includes(action) ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
    return { ok: false, message: "Demo booking is unavailable." };
  try {
    const client = await createSupabaseServerClient();
    const { data: { user } } = await client.auth.getUser();
    if (!user?.email_confirmed_at) return { ok: false, message: "Sign in with a verified account." };
    const { data: profile } = await client.from("profiles").select("role,onboarding_status").eq("user_id",user.id).maybeSingle();
    if (profile?.onboarding_status !== "complete" || !["founder","investor","talent","mentor"].includes(profile.role))
      return { ok: false, message: "Complete your profile first." };
    const { error } = await client.rpc("manage_demo_booking",{p_action:action,p_id:id});
    if (error) return { ok: false, message: "Demo booking unavailable. Refresh and retry." };
    revalidatePath("/bookings");
    revalidatePath("/mentors", "layout");
    return { ok: true, message: "Free demo booking updated." };
  } catch { return { ok: false, message: "Demo booking could not be updated." }; }
}
