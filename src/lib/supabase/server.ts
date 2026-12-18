import "server-only";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/types/database.types";

export async function createSupabaseServerClient(options?: { requestTimeoutMs?: number }) {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase public environment variables are missing.");

  return createServerClient<Database>(url, key, {
    ...(options?.requestTimeoutMs ? {
      global: {
        fetch: (input: RequestInfo | URL, init?: RequestInit) => {
          const timeout = AbortSignal.timeout(options.requestTimeoutMs!);
          const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
          return fetch(input, { ...init, signal });
        },
      },
    } : {}),
    cookies: {
      getAll() { return cookieStore.getAll(); },
      setAll(items) {
        try {
          items.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components cannot write cookies. Route handlers and server actions can.
        }
      },
    },
  });
}

// Call auth.getUser() (not getSession()) before privileged server operations.
