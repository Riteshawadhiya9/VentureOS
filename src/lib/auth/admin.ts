import "server-only";
import type { createSupabaseServerClient } from "@/lib/supabase/server";

export async function hasAdminAccess(client: Awaited<ReturnType<typeof createSupabaseServerClient>>) {
  const { data, error } = await client.rpc("admin_access_status");
  return !error && data === true;
}
