import { NextResponse, type NextRequest } from "next/server";
import { refreshSupabaseSession } from "@/lib/supabase/middleware";

const DEMO_HEADERS = {
  "Cache-Control": "no-store",
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
};

export function middleware(request: NextRequest) {
  if (process.env.VENTUREOS_INTERVIEW_DEMO === "1") {
    return routeIsolatedInterviewDemo(request);
  }
  return refreshSupabaseSession(request);
}

function routeIsolatedInterviewDemo(request: NextRequest) {
  const rawHost = (request.headers.get("host") || request.nextUrl.host).toLowerCase();
  const hostname = rawHost.startsWith("[")
    ? rawHost.slice(1, rawHost.indexOf("]"))
    : rawHost.split(":")[0];
  const localHost = ["localhost", "127.0.0.1", "::1"].includes(hostname);
  const onVercel = process.env.VERCEL === "1";
  if (!localHost && !onVercel) {
    return new NextResponse("Local interview demo only.", {
      status: 404,
      headers: DEMO_HEADERS,
    });
  }

  const path = request.nextUrl.pathname;
  if (path === "/interview-demo") {
    return NextResponse.next({ headers: DEMO_HEADERS });
  }
  if (path === "/api" || path.startsWith("/api/")) {
    return NextResponse.json(
      { error: "API routes are disabled in the isolated interview demo." },
      { status: 503, headers: DEMO_HEADERS },
    );
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return NextResponse.json(
      { error: "Writes are disabled in the isolated interview demo." },
      { status: 405, headers: { ...DEMO_HEADERS, Allow: "GET, HEAD" } },
    );
  }

  const demoUrl = request.nextUrl.clone();
  demoUrl.pathname = "/interview-demo";
  demoUrl.search = "";
  demoUrl.searchParams.set("route", routeKey(path));
  return NextResponse.rewrite(demoUrl, { headers: DEMO_HEADERS });
}

function routeKey(path: string) {
  if (path === "/") return "home";
  if (path === "/dashboard") return "dashboard";
  const roleDashboard = path.match(/^\/dashboard\/(founder|investor|mentor|talent)$/);
  if (roleDashboard) return `dashboard-${roleDashboard[1]}`;
  if (path === "/dashboard/admin") return "admin";
  if (path.startsWith("/dashboard/")) return "workspace";
  if (path.startsWith("/admin")) return "admin";
  if (path.startsWith("/startups")) return "startups";
  if (path.startsWith("/investors")) return "investors";
  if (path.startsWith("/jobs")) return "jobs";
  if (path.startsWith("/applications")) return "applications";
  if (path.startsWith("/mentors") || path.startsWith("/bookings")) return "mentors";
  if (path.startsWith("/funding") || path.startsWith("/saved")) return "funding";
  if (path.startsWith("/community")) return "community";
  if (path.startsWith("/messages")) return "messages";
  if (path.startsWith("/notifications")) return "notifications";
  if (path.startsWith("/connections")) return "connections";
  if (path.startsWith("/copilot")) return "copilot";
  if (path.startsWith("/settings")) return "settings";
  if (path.startsWith("/mfa")) return "security";
  if (path.startsWith("/sign-up") || path.startsWith("/onboarding")) return "signup-disabled";
  if (path.startsWith("/sign-in") || path.startsWith("/auth") || path.startsWith("/verify-email") || path.startsWith("/forgot-password") || path.startsWith("/reset-password")) return "signin-disabled";
  return "home";
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|images/).*)"] };
