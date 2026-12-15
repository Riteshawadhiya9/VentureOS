import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadNotifications } from "./actions";
import { NotificationInbox } from "@/components/notifications/notification-inbox";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/sign-in?next=%2Fnotifications");
  const { data: profile } = await client.from("profiles").select("role,onboarding_status").eq("user_id", user.id).maybeSingle();
  if (!profile || profile.onboarding_status !== "complete") redirect("/auth/continue");
  const dashboard = profile.role === "admin" ? "/admin" : `/dashboard/${profile.role}`;
  let initial: Awaited<ReturnType<typeof loadNotifications>> | null = null;
  try { initial = await loadNotifications(); } catch { /* The inbox provides a retry. */ }
  return <main className="min-h-screen bg-surface px-4 py-8 text-on-surface md:px-8">
    <div className="mx-auto max-w-3xl">
      <Link href={dashboard} className="text-sm text-on-surface-variant underline">← Dashboard</Link>
      <header className="mt-6"><p className="text-xs uppercase tracking-wider text-accent">Your account</p><h1 className="mt-2 font-headline text-3xl font-semibold">Notifications</h1><p className="mt-2 text-sm text-on-surface-variant">Private updates for your account.</p></header>
      <NotificationInbox initial={initial} />
    </div>
  </main>;
}
