import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export async function communityStats(client: Client, ids: string[], userId: string) {
  const entries = await Promise.all(ids.map(async id => {
    const [likes, comments, mine] = await Promise.all([
      client.from("likes").select("post_id", { count: "exact", head: true }).eq("post_id", id),
      client.from("comments").select("id", { count: "exact", head: true }).eq("post_id", id).eq("status", "published"),
      client.from("likes").select("post_id").eq("post_id", id).eq("user_id", userId).maybeSingle(),
    ]);
    return [id, { likes: likes.count ?? 0, comments: comments.count ?? 0, liked: Boolean(mine.data), error: Boolean(likes.error || comments.error || mine.error) }] as const;
  }));
  return new Map(entries);
}
