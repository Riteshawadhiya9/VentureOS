"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasAdminAccess } from "@/lib/auth/admin";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function decideAdminCase(formData: FormData) {
  const caseType = String(formData.get("case_type") ?? "");
  const caseId = String(formData.get("case_id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  const allowed = caseType === "verification" ? ["approve", "reject"] : caseType === "report" ? ["resolve", "dismiss"] : [];
  if (!uuid.test(caseId) || !allowed.includes(decision) || reason.length < 3 || reason.length > 1200) {
    redirect("/admin?result=invalid");
  }
  // The queue cannot yet review private evidence. Keep this server-side gate
  // even though the approval control is absent from the page.
  if (caseType === "verification" && decision === "approve") {
    redirect("/admin?result=evidence_required");
  }

  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/sign-in");
  const { data: profile } = await client.from("profiles").select("role").eq("user_id", user.id).maybeSingle();
  if (profile?.role !== "admin") redirect("/startups");
  if (!await hasAdminAccess(client)) redirect("/mfa");

  const { error } = await client.rpc("admin_resolve_case", {
    p_case_type: caseType,
    p_case_id: caseId,
    p_decision: decision,
    p_reason: reason,
  });
  revalidatePath("/admin");
  if (error) redirect(`/admin?result=${error.code === "55000" ? "stale" : "error"}`);
  redirect("/admin?result=success");
}

export async function signOutAdmin() {
  const client = await createSupabaseServerClient();
  await client.auth.signOut();
  redirect("/sign-in");
}
