"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NOTIFICATION_PAGE_SIZE, parseNotificationCursor } from "@/lib/notifications/format";

async function authenticated() {
  const client = await createSupabaseServerClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) throw new Error("Sign in to view notifications.");
  return { client, user };
}

export async function loadNotifications(before?: string | null) {
  const cursor = parseNotificationCursor(before);
  if (before && !cursor) throw new Error("Invalid notification cursor.");
  const { client, user } = await authenticated();
  let query = client.from("notifications").select("id,kind,entity_id,created_at,read_at")
    .eq("recipient_id", user.id).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(NOTIFICATION_PAGE_SIZE + 1);
  if (cursor) query = query.or(`created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`);
  const { data, error } = await query;
  if (error) throw new Error("Notifications could not be loaded.");
  const rows = (data ?? []).slice(0, NOTIFICATION_PAGE_SIZE);
  const last = rows.at(-1);
  return { rows, next: data && data.length > NOTIFICATION_PAGE_SIZE && last ? `${last.created_at}|${last.id}` : null };
}

export async function getUnreadNotifications() {
  const { client, user } = await authenticated();
  const { count, error } = await client.from("notifications").select("id", { count: "exact", head: true }).eq("recipient_id", user.id).is("read_at", null);
  if (error || count === null) throw new Error("Unread count is unavailable.");
  return count;
}

export async function readNotification(id: string) {
  const { client } = await authenticated();
  const { error } = await client.rpc("mark_notification_read", { p_id: id });
  if (error) throw new Error("Notification could not be marked as read.");
}

export async function readAllNotifications() {
  const { client } = await authenticated();
  const { error } = await client.rpc("mark_all_notifications_read");
  if (error) throw new Error("Notifications could not be marked as read.");
}
