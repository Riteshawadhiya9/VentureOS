import "server-only";
import type { createSupabaseServerClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export async function profileSummaries(client: Client, ids: string[]) {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map<string, { name: string | null; role: string | null }>();
  const { data } = await client.from("profile_summaries").select("user_id,name,role").in("user_id", unique);
  return new Map((data ?? []).filter(row => row.user_id !== null).map(row => [row.user_id!, row]));
}
