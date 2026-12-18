"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function signInWithPassword(email: string, password: string): Promise<{ ok: boolean; message?: string }> {
  if (typeof email !== "string" || typeof password !== "string" ||
      email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !password.length || password.length > 1024) {
    return { ok: false, message: "Enter a valid email and password." };
  }
  try {
    const client = await createSupabaseServerClient({ requestTimeoutMs: 15000 });
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (!error) return { ok: true };
    if (error.code === "invalid_credentials") return { ok: false, message: "Email or password is incorrect." };
    if (error.code === "email_not_confirmed") return { ok: false, message: "Verify your email before signing in." };
    if (error.status === 429) return { ok: false, message: "Too many attempts. Please wait and try again." };
  } catch {
    // Never return provider details or credentials to the browser.
  }
  return { ok: false, message: "Sign-in is temporarily unavailable. Please try again." };
}
