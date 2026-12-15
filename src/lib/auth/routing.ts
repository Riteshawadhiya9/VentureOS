export const AUTH_ROLES = ["founder", "investor", "mentor", "talent"] as const;
export type UserRole = (typeof AUTH_ROLES)[number] | "admin";

export function safeNext(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\r\n]/.test(value)) return null;
  try {
    const url = new URL(value, "http://ventureos.local");
    if (url.origin !== "http://ventureos.local" || url.pathname.startsWith("//")) return null;
    return url.pathname + url.search;
  } catch { return null; }
}

export function destination(profile: { role: string; onboarding_status: string } | null): string {
  if (!profile || profile.onboarding_status !== "complete") return "/onboarding/role";
  return profile.role === "admin" ? "/admin" : AUTH_ROLES.includes(profile.role as (typeof AUTH_ROLES)[number]) ? `/dashboard/${profile.role}` : "/startups";
}
