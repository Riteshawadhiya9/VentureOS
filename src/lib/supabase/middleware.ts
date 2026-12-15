import type { Database } from "@/types/database.types";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { safeNext, destination } from "@/lib/auth/routing";

export async function refreshSupabaseSession(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const client = createServerClient<Database>(url, key, {
    cookies: {
      getAll() { return request.cookies.getAll(); },
      setAll(items) {
        items.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await client.auth.getUser();
  function go(url: URL) {
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie));
    return redirect;
  }
  const path = request.nextUrl.pathname;
  const protectedPath = path === "/community" || path.startsWith("/community/") || path === "/settings" || path === "/mfa" || path === "/messages" || path === "/connections" || path === "/notifications" || path === "/saved" || path.startsWith("/dashboard") || path.startsWith("/onboarding") || path.startsWith("/admin") || path.startsWith("/copilot") || path === "/reset-password";
  if (protectedPath && !user) {
    const target = new URL("/sign-in", request.url);
    if (path !== "/reset-password") target.searchParams.set("next", path);
    return go(target);
  }
  if (user && protectedPath) {
    if (!user.email_confirmed_at && path !== "/reset-password") return go(new URL("/verify-email", request.url));
    if (path.startsWith("/dashboard") || path.startsWith("/admin")) {
      const { data: profile } = await client.from("profiles").select("role,onboarding_status").eq("user_id", user.id).maybeSingle();
      if (!profile || profile.onboarding_status !== "complete") return go(new URL("/onboarding/role", request.url));
      if (path.startsWith("/admin") && profile.role !== "admin") return go(new URL("/startups", request.url));
      if (path.startsWith("/admin")) {
        const { data: allowed, error } = await client.rpc("admin_access_status");
        if (error || !allowed) return go(new URL("/mfa", request.url));
      }
      if (path.startsWith("/dashboard/startups") || path.startsWith("/dashboard/jobs") || path === "/dashboard/pitch-decks") {
        if (profile.role !== "founder") return go(new URL(destination(profile), request.url));
      } else if (path.startsWith("/dashboard/resumes")) {
        if (profile.role !== "talent") return go(new URL(destination(profile), request.url));
      } else if (path.startsWith("/dashboard") && !path.startsWith(`/dashboard/${profile.role}`)) return go(new URL(destination(profile), request.url));
    }
  }
  if (user && (path === "/sign-in" || path === "/sign-up")) {
    const { data: profile } = await client.from("profiles").select("role,onboarding_status").eq("user_id", user.id).maybeSingle();
    const next = safeNext(request.nextUrl.searchParams.get("next"));
    return go(new URL(next && !next.startsWith("/auth") ? next : destination(profile), request.url));
  }
  return response;
}

