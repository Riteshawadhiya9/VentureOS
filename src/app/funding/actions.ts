"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasAdminAccess } from "@/lib/auth/admin";
import { fundingFields, fundingStatuses, officialFundingUrl, type FundingStatus } from "@/lib/funding/validation";

export type FundingResult = { ok: boolean; message: string; saved?: boolean; status?: FundingStatus };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const failed: FundingResult = { ok: false, message: "The funding action could not be completed. Refresh and retry." };

async function context(admin = false) {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) return null;
  const { data: profile, error } = await client.from("profiles").select("role,onboarding_status").eq("user_id", user.id).maybeSingle();
  if (error || !profile || profile.onboarding_status !== "complete" || (admin && profile.role !== "admin")) return null;
  if (admin && !await hasAdminAccess(client)) return null;
  return { client, user };
}

function refresh(id?: string) {
  revalidatePath("/funding");
  revalidatePath("/admin/funding");
  if (id) revalidatePath(`/funding/${id}`);
  for (const role of ["founder", "investor", "mentor", "talent"]) revalidatePath(`/dashboard/${role}`);
}

export async function manageFundingOpportunity(_: FundingResult, form: FormData): Promise<FundingResult> {
  void _;
  const operation = String(form.get("operation") ?? "");
  const id = String(form.get("id") ?? "");
  if (!["create", "update", "publish", "archive"].includes(operation) || (operation !== "create" && !uuid.test(id))) return failed;
  const ctx = await context(true);
  if (!ctx) return { ok: false, message: "A verified Admin account with completed onboarding is required." };
  const { client } = ctx;
  try {
    if (operation === "create") {
      const fields = fundingFields(form);
      const { data, error } = await client.from("funding_opportunities").insert({ ...fields, status: "draft" }).select("id").single();
      if (error || !data) return failed;
      refresh(data.id);
      return { ok: true, message: "Funding draft created. Check the official source before publishing." };
    }
    if (operation === "update") {
      const fields = fundingFields(form);
      const { data, error } = await client.from("funding_opportunities").update(fields).eq("id", id).select("id");
      if (error || !data?.length) return failed;
      refresh(id);
      return { ok: true, message: "Funding opportunity updated." };
    }
    const { data: current, error: readError } = await client.from("funding_opportunities").select("id,status,title,eligibility,source_url,source_version").eq("id", id).maybeSingle();
    if (readError || !current) return failed;
    const next = operation === "publish" ? "published" : "archived";
    if (current.status === next) return { ok: true, message: next === "published" ? "Already published." : "Already archived." };
    if (next === "published") {
      officialFundingUrl(current.source_url);
      if (current.title.trim().length < 3 || (current.eligibility?.trim().length ?? 0) < 10 ||
          (current.source_version?.trim().length ?? 0) < 3) throw new Error("Complete the source reference and eligibility, then verify the official source before publishing.");
    }
    const { data, error } = await client.from("funding_opportunities").update({ status: next }).eq("id", id).eq("status", current.status).select("id");
    if (error || !data?.length) return failed;
    refresh(id);
    return { ok: true, message: next === "published" ? "Published. Applications take place on the official external site." : "Archived and removed from public discovery." };
  } catch (error) { return { ok: false, message: error instanceof Error ? error.message : failed.message }; }
}

export async function toggleFundingSave(id: string, _: FundingResult): Promise<FundingResult> {
  void _;
  if (!uuid.test(id)) return failed;
  const ctx = await context();
  if (!ctx) return { ok: false, message: "Sign in with a verified, completed account to save opportunities." };
  const { client, user } = ctx;
  const current = await client.from("funding_tracking").select("status").eq("user_id", user.id).eq("opportunity_id", id).maybeSingle();
  if (current.error) return failed;
  if (current.data) {
    const { data, error } = await client.from("funding_tracking").delete().eq("user_id", user.id).eq("opportunity_id", id).select("opportunity_id");
    if (error || !data?.length) return failed;
    return { ok: true, saved: false, message: "Removed from your saved opportunities." };
  }
  const target = await client.from("funding_opportunities").select("id").eq("id", id).eq("status", "published").maybeSingle();
  if (target.error || !target.data) return { ok: false, message: "Only published opportunities can be saved." };
  const { error } = await client.from("funding_tracking").insert({ user_id: user.id, opportunity_id: id, status: "saved" });
  if (error && error.code !== "23505") return failed;
  return { ok: true, saved: true, status: "saved", message: "Saved to your funding list." };
}

export async function setFundingTrackingStatus(id: string, _: FundingResult, form: FormData): Promise<FundingResult> {
  void _;
  const status = String(form.get("status") ?? "") as FundingStatus;
  if (!uuid.test(id) || !fundingStatuses.includes(status)) return failed;
  const ctx = await context();
  if (!ctx) return { ok: false, message: "Sign in with a verified, completed account to track opportunities." };
  const { client, user } = ctx;
  const { data, error } = await client.from("funding_tracking").update({ status }).eq("user_id", user.id).eq("opportunity_id", id).select("opportunity_id");
  if (error || !data?.length) return { ok: false, message: "Save this opportunity before tracking it, then try again." };
  return { ok: true, saved: true, status, message: "Your personal tracking status was updated. VentureOS did not submit an application." };
}
