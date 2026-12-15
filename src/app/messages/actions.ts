"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;
const PAGE_SIZE = 50;
type MessageRow = { id: string; conversation_id: string; sender_id: string; body: string; created_at: string; client_key: string | null };
export async function openConversation(connectionId: string) {
  if (!uuid.test(connectionId)) return { ok: false as const, message: "Connection unavailable." };
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) return { ok: false as const, message: "Sign in to start messaging." };
  const { data, error } = await client.rpc("open_connection_conversation", { p_connection_id: connectionId });
  return error || !data ? { ok: false as const, message: "Messaging is available only between accepted connections." } : { ok: true as const, conversationId: data };
}

export async function sendMessage(conversationId: string, body: string, clientKey: string) {
  const text = body.trim();
  if (!uuid.test(conversationId) || !uuid.test(clientKey) || text.length < 1 || text.length > 10000) return { ok: false as const, message: "Messages must contain 1–10,000 characters." };
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) return { ok: false as const, message: "Sign in to send a message." };
  const { data, error } = await client.from("messages").insert({ conversation_id: conversationId, sender_id: user.id, body: text, client_key: clientKey }).select("id,conversation_id,sender_id,body,created_at,client_key").single();
  if (error?.code === "23505") {
    const { data: existing } = await client.from("messages").select("id,conversation_id,sender_id,body,created_at,client_key")
      .eq("conversation_id", conversationId).eq("sender_id", user.id).eq("client_key", clientKey).maybeSingle();
    if (existing) revalidatePath("/messages");
    return { ok: true as const, duplicate: true as const, message: "Message already sent.", row: existing };
  }
  if (!error) revalidatePath("/messages");
  return error || !data ? { ok: false as const, message: "Message could not be sent." } : { ok: true as const, message: "Message sent.", row: data };
}

export async function markMessagesRead(conversationId: string, messageIds: string[]) {
  if (!uuid.test(conversationId) || messageIds.length > 100 || messageIds.some(id => !uuid.test(id))) return { ok: false as const };
  if (!messageIds.length) return { ok: true as const };
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) return { ok: false as const };
  const { error } = await client.rpc("mark_conversation_read", { p_conversation_id: conversationId, p_message_ids: messageIds });
  if (!error) revalidatePath("/messages");
  return { ok: !error };
}

export async function loadOlderMessages(conversationId: string, beforeCreatedAt: string, beforeId: string) {
  if (!uuid.test(conversationId) || !uuid.test(beforeId) || beforeCreatedAt.length > 40 || !timestamp.test(beforeCreatedAt) || !Number.isFinite(Date.parse(beforeCreatedAt))) {
    return { ok: false as const, message: "Message history cursor is invalid." };
  }
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) return { ok: false as const, message: "Sign in to view message history." };
  const { data, error } = await client.from("messages")
    .select("id,conversation_id,sender_id,body,created_at,client_key")
    .eq("conversation_id", conversationId)
    .or(`created_at.lt.${beforeCreatedAt},and(created_at.eq.${beforeCreatedAt},id.lt.${beforeId})`)
    .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(PAGE_SIZE + 1);
  if (error) return { ok: false as const, message: "Earlier messages could not be loaded." };
  const hasMore = (data ?? []).length > PAGE_SIZE;
  const rows = (data ?? []).slice(0, PAGE_SIZE).reverse() as MessageRow[];
  return { ok: true as const, rows, hasMore };
}
