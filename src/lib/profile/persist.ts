import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
type RoleTable = "investor_profiles" | "mentor_profiles" | "talent_profiles";
type Details = Database["public"]["Tables"][RoleTable]["Update"];
// Do not upsert: ON CONFLICT also tries to update user_id, which is immutable.
export async function persistDetails(client: SupabaseClient<Database>, table: RoleTable, userId: string, fields: Details) {
  const { data, error } = await client.from(table).update(fields).eq("user_id", userId).select("user_id");
  if (error) return { error };
  if (data?.length) return { error: null };
  return client.from(table).insert({ ...fields, user_id: userId });
}
