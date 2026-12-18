import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth/routing";
import { oauthFailureCode } from "@/lib/auth/google-oauth";
import type { EmailOtpType } from "@supabase/supabase-js";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const client = await createSupabaseServerClient();
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const next = safeNext(url.searchParams.get("next"));
  // Google uses the fixed callback without an email-link destination.
  const oauth = !url.searchParams.has("next") && !tokenHash;
  const providerError = url.searchParams.get("error");
  const oauthFailure = () => NextResponse.redirect(new URL(`/sign-in?oauth=${oauthFailureCode(providerError)}`, url.origin));
  if (providerError && oauth) return oauthFailure();
  const recovery = type === "recovery" || next === "/reset-password";
  let error: "exchange" | "invalid" | undefined;
  try {
    if (code) {
      const result = await client.auth.exchangeCodeForSession(code);
      if (result.error) error = "exchange";
    } else if (tokenHash && (type === "signup" || type === "recovery" || type === "email")) {
      const result = await client.auth.verifyOtp({ token_hash: tokenHash, type: type as EmailOtpType });
      if (result.error) error = "invalid";
    } else error = "invalid";
  } catch { error = "exchange"; }
  if (error && oauth) return oauthFailure();
  if (error) return NextResponse.redirect(new URL(recovery ? `/forgot-password?error=${error}` : `/verify-email?error=${error}`, url.origin));
  if (recovery) return NextResponse.redirect(new URL("/reset-password", url.origin));
  let user;
  try {
    const result = await client.auth.getUser();
    user = result.data.user;
  } catch {
    return oauth ? oauthFailure() : NextResponse.redirect(new URL("/verify-email?error=exchange", url.origin));
  }
  if (!user && oauth) return oauthFailure();
  if (!user?.email_confirmed_at) return NextResponse.redirect(new URL("/verify-email", url.origin));
  return NextResponse.redirect(new URL(next || (oauth ? "/auth/continue" : "/onboarding/role"), url.origin));
}
