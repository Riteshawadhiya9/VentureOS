import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth/routing";
import type { EmailOtpType } from "@supabase/supabase-js";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const client = await createSupabaseServerClient();
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const recovery = type === "recovery" || safeNext(url.searchParams.get("next")) === "/reset-password";
  let error: "exchange" | "invalid" | undefined;
  if (code) {
    const result = await client.auth.exchangeCodeForSession(code);
    if (result.error) error = "exchange";
  } else if (tokenHash && (type === "signup" || type === "recovery" || type === "email")) {
    const result = await client.auth.verifyOtp({ token_hash: tokenHash, type: type as EmailOtpType });
    if (result.error) error = "invalid";
  } else error = "invalid";
  if (error) return NextResponse.redirect(new URL(recovery ? `/forgot-password?error=${error}` : `/verify-email?error=${error}`, url.origin));
  if (type === "recovery" || safeNext(url.searchParams.get("next")) === "/reset-password") return NextResponse.redirect(new URL("/reset-password", url.origin));
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) return NextResponse.redirect(new URL("/verify-email", url.origin));
  return NextResponse.redirect(new URL(safeNext(url.searchParams.get("next")) || "/onboarding/role", url.origin));
}
