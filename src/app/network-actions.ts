"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type NetworkResult = { ok: boolean; message: string; active?: boolean };
const invalid: NetworkResult = { ok: false, message: "This action could not be completed. Refresh and try again." };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function context(role?: "investor") {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) return null;
  const { data: profile, error } = await client.from("profiles").select("role,onboarding_status").eq("user_id", user.id).maybeSingle();
  if (error || !profile || profile.onboarding_status !== "complete" || (role && profile.role !== role)) return null;
  return { client, user };
}

export async function toggleStartupSave(id: string, previous: NetworkResult): Promise<NetworkResult> {
  void previous;
  if (!uuid.test(id)) return invalid;
  const ctx = await context("investor");
  if (!ctx) return { ok: false, message: "Sign in with a completed Investor profile to save startups." };
  const { client, user } = ctx;
  const existing = await client.from("saved_items").select("entity_id").eq("user_id",user.id).eq("entity_type","startup").eq("entity_id",id).maybeSingle();
  if (existing.error) return invalid;
  if (existing.data) {
    const { error } = await client.from("saved_items").delete().eq("user_id",user.id).eq("entity_type","startup").eq("entity_id",id);
    if (error) return invalid;
    revalidatePath("/saved"); revalidatePath("/dashboard/investor");
    return { ok: true, active: false, message: "Removed from your watchlist." };
  }
  const target = await client.from("startups").select("id").eq("id",id).eq("status","published").maybeSingle();
  if (target.error || !target.data) return { ok:false, message:"Only published startups can be saved." };
  const { error } = await client.from("saved_items").insert({ user_id:user.id,entity_type:"startup",entity_id:id });
  if (error && error.code !== "23505") return invalid;
  revalidatePath("/saved"); revalidatePath("/dashboard/investor");
  return { ok:true,active:true,message:"Saved to your watchlist." };
}

export async function toggleInvestmentInterest(id: string, previous: NetworkResult): Promise<NetworkResult> {
  void previous;
  if (!uuid.test(id)) return invalid;
  const ctx = await context("investor");
  if (!ctx) return { ok:false,message:"Sign in with a completed Investor profile to express interest." };
  const { client,user } = ctx;
  const current = await client.from("investment_interests").select("status").eq("investor_id",user.id).eq("startup_id",id).maybeSingle();
  if (current.error) return invalid;
  if (current.data?.status === "interested") {
    const { data,error } = await client.from("investment_interests").update({status:"withdrawn"}).eq("investor_id",user.id).eq("startup_id",id).eq("status","interested").select("startup_id");
    if (error || !data?.length) return invalid;
    revalidatePath("/dashboard/investor");
    return { ok:true,active:false,message:"Interest withdrawn." };
  }
  const target = await client.from("startups").select("id").eq("id",id).eq("status","published").maybeSingle();
  if (target.error || !target.data) return { ok:false,message:"Interest is available only for published startups." };
  if (current.data) {
    const {data,error} = await client.from("investment_interests").update({status:"interested"}).eq("investor_id",user.id).eq("startup_id",id).eq("status","withdrawn").select("startup_id");
    if (error || !data?.length) return invalid;
  } else {
    const {error} = await client.from("investment_interests").insert({investor_id:user.id,startup_id:id,status:"interested"});
    if (error && error.code !== "23505") return invalid;
  }
  revalidatePath("/dashboard/investor");
  return { ok:true,active:true,message:"Nonbinding interest recorded." };
}

export async function changeConnection(targetId: string, decision: "request"|"accept"|"decline"|"cancel", previous: NetworkResult): Promise<NetworkResult> {
  void previous;
  if (!uuid.test(targetId)) return invalid;
  const ctx = await context();
  if (!ctx) return {ok:false,message:"Sign in and complete onboarding to manage connections."};
  const {client,user} = ctx;
  if (decision === "request") {
    if (targetId === user.id) return {ok:false,message:"You cannot connect with yourself."};
    const recipient = await client.from("profiles").select("user_id").eq("user_id",targetId).eq("onboarding_status","complete").maybeSingle();
    if (recipient.error || !recipient.data) return {ok:false,message:"This member is unavailable."};
    const prior = await client.from("connections").select("id,requester_id,status").or(`and(requester_id.eq.${user.id},recipient_id.eq.${targetId}),and(requester_id.eq.${targetId},recipient_id.eq.${user.id})`).maybeSingle();
    if (prior.error) return invalid;
    if (prior.data) {
      if (prior.data.requester_id !== user.id || !["declined","cancelled"].includes(prior.data.status)) return {ok:false,message:"A connection already exists or awaits a response."};
      const {data,error} = await client.from("connections").update({status:"pending"}).eq("id",prior.data.id).eq("requester_id",user.id).eq("status",prior.data.status).select("id");
      if (error || !data?.length) return invalid;
    } else {
      const {error} = await client.from("connections").insert({requester_id:user.id,recipient_id:targetId,status:"pending"});
      if (error) return {ok:false,message:error.code === "23505" ? "A connection request already exists." : "Connection request could not be sent."};
    }
    revalidatePath("/connections");
    return {ok:true,message:"Connection request sent."};
  }
  const status = decision === "accept" ? "accepted" : decision === "decline" ? "declined" : "cancelled";
  let query = client.from("connections").update({status}).eq("id",targetId).eq("status","pending");
  query = decision === "cancel" ? query.eq("requester_id",user.id) : query.eq("recipient_id",user.id);
  const {data,error} = await query.select("id");
  if (error || !data?.length) return {ok:false,message:"This request is unavailable or already handled."};
  revalidatePath("/connections");
  return {ok:true,message:decision === "accept" ? "Connection accepted." : decision === "decline" ? "Request declined." : "Request cancelled."};
}
