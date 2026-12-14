"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { communityBody, communityReason, communityUuid } from "@/lib/community/validation";

export type CommunityResult = { ok: boolean; message: string; id?: string; liked?: boolean; changed?: boolean };
const failure = (message = "The community action could not be completed. Try again."): CommunityResult => ({ ok: false, message });

async function context() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) return null;
  const { data: profile, error } = await client.from("profiles").select("onboarding_status").eq("user_id", user.id).maybeSingle();
  if (error || profile?.onboarding_status !== "complete") return null;
  return { client, user };
}

export async function createCommunityPost(body: string): Promise<CommunityResult> {
  const text = communityBody(body, 10000);
  if (!text) return failure("Write a post of 1–10,000 characters.");
  const ctx = await context();
  if (!ctx) return failure("Sign in with a completed account to post.");
  const { data, error } = await ctx.client.from("posts").insert({ author_id: ctx.user.id, body: text }).select("id").single();
  return error || !data ? failure() : { ok: true, id: data.id, message: "Post published." };
}

export async function updateCommunityContent(kind: "post" | "comment", id: string, operation: "edit" | "remove", body?: string): Promise<CommunityResult> {
  if (!communityUuid(id) || !["post", "comment"].includes(kind) || !["edit", "remove"].includes(operation)) return failure();
  const text = operation === "edit" ? communityBody(body ?? "", kind === "post" ? 10000 : 5000) : null;
  if (operation === "edit" && !text) return failure("Enter a nonempty message within the field limit.");
  const ctx = await context();
  if (!ctx) return failure("Sign in with a completed account to edit content.");
  const table = kind === "post" ? "posts" : "comments";
  const change = operation === "edit" ? { body: text! } : { status: "removed" };
  const { data, error } = await ctx.client.from(table).update(change).eq("id", id).eq("author_id", ctx.user.id).eq("status", "published").select("id");
  return error || !data?.length ? failure("This content is unavailable or cannot be changed.") :
    { ok: true, message: operation === "edit" ? "Changes saved." : "Content removed from the community." };
}

export async function createCommunityComment(postId: string, body: string): Promise<CommunityResult> {
  if (!communityUuid(postId)) return failure();
  const text = communityBody(body, 5000);
  if (!text) return failure("Write a comment of 1–5,000 characters.");
  const ctx = await context();
  if (!ctx) return failure("Sign in with a completed account to comment.");
  const { data, error } = await ctx.client.from("comments").insert({ post_id: postId, author_id: ctx.user.id, body: text }).select("id").single();
  return error || !data ? failure("The post is unavailable or the comment could not be added.") :
    { ok: true, id: data.id, message: "Comment added." };
}

export async function toggleCommunityLike(postId: string, currentlyLiked: boolean): Promise<CommunityResult> {
  if (!communityUuid(postId)) return failure();
  const ctx = await context();
  if (!ctx) return failure("Sign in with a completed account to like posts.");
  if (currentlyLiked) {
    const { data, error } = await ctx.client.from("likes").delete().eq("post_id", postId).eq("user_id", ctx.user.id).select("post_id");
    return error || !data?.length ? failure() : { ok: true, liked: false, changed: true, message: "Like removed." };
  }
  const { error } = await ctx.client.from("likes").insert({ post_id: postId, user_id: ctx.user.id });
  if (error && error.code !== "23505") return failure("Only published posts can be liked.");
  return { ok: true, liked: true, changed: !error, message: error ? "Already liked." : "Post liked." };
}

export async function reportCommunityContent(kind: "post" | "comment", id: string, reason: string): Promise<CommunityResult> {
  if (!communityUuid(id) || !["post", "comment"].includes(kind)) return failure();
  const text = communityReason(reason);
  if (!text) return failure("Explain the report in 3–1,200 characters.");
  const ctx = await context();
  if (!ctx) return failure("Sign in with a completed account to report content.");
  const { error } = await ctx.client.from("reports").insert({ reporter_id: ctx.user.id, target_type: kind, target_id: id, reason: text });
  return error ? failure("This content is unavailable or the report could not be submitted.") :
    { ok: true, message: "Report sent to Admin for review." };
}
