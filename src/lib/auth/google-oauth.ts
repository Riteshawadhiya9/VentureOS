// Keep the OAuth redirect fixed so the Supabase allowlist can use an exact URL.
export function googleCallbackUrl(origin: string): string {
  return new URL("/auth/callback", origin).toString();
}

// Provider error descriptions may contain sensitive or untrusted text.
export function oauthFailureCode(error: string | null): "cancelled" | "failed" {
  return error === "access_denied" ? "cancelled" : "failed";
}

export function oauthErrorMessage(code: string | undefined): string | null {
  if (code === "cancelled") return "Google sign-in was cancelled. You can try again or use your email and password.";
  if (code === "failed") return "Google sign-in could not be completed. Please try again or use your email and password.";
  return null;
}
