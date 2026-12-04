declare module "@supabase/ssr" {
  import type { SupabaseClient } from "@supabase/supabase-js";
  import type { ResponseCookie } from "next/dist/compiled/@edge-runtime/cookies";
  type CookieOptions = Partial<Omit<ResponseCookie, "name" | "value">>;
  type CookieItem = { name: string; value: string; options?: CookieOptions };
  export function createBrowserClient<Database = unknown>(
    supabaseUrl: string,
    supabaseKey: string,
  ): SupabaseClient<Database>;
  export function createServerClient<Database = unknown>(
    supabaseUrl: string,
    supabaseKey: string,
    options: { cookies: { getAll(): { name: string; value: string }[]; setAll(items: CookieItem[]): void } },
  ): SupabaseClient<Database>;
}

