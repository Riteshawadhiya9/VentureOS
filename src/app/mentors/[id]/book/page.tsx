import { DemoControl } from "@/components/mentorship/demo-control";
import { demoBookingConfigured } from "@/lib/mentorship/demo";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ConsultationCheckout } from "@/components/mentorship/consultation-checkout";
import { razorpayTestConfig } from "@/lib/payments/razorpay-server";
import type { DashboardRole } from "@/lib/dashboard/types";

const formatUtc = (value: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeStyle: "short", timeZone: "UTC" }).format(new Date(value)) + " UTC";

export default async function MentorBookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(`/mentors/${id}/book`)}`);
  if (!user.email_confirmed_at) redirect("/verify-email");
  const { data: profile, error: profileError } = await client.from("profiles").select("name,role,onboarding_status,avatar_path").eq("user_id", user.id).maybeSingle();
  if (profileError) throw new Error("Your profile could not be loaded.");
  if (!profile || profile.onboarding_status !== "complete") redirect("/onboarding/role");
  if (profile.role === "mentor" || !["founder", "investor", "talent"].includes(profile.role)) redirect("/bookings");
  const [{ data: mentor, error: mentorError }, slots] = await Promise.all([
    client.from("mentor_profiles").select("headline,expertise,profiles!inner(name,role,onboarding_status)").eq("user_id", id).eq("profiles.role", "mentor").eq("profiles.onboarding_status", "complete").maybeSingle(),
    client.rpc("get_open_mentor_slots", { p_mentor_id: id, p_limit: 50 }),
  ]);
  if (mentorError) throw new Error("Mentor information could not be loaded.");
  if (!mentor) notFound();
  const avatarUrl = profile.avatar_path?.startsWith(`${user.id}/`) ? client.storage.from("avatars").getPublicUrl(profile.avatar_path).data.publicUrl : null;
  const paymentsEnabled = Boolean(razorpayTestConfig());
  const demoEnabled = demoBookingConfigured() && (await client.rpc("demo_booking_enabled")).data === true;
  return <DashboardShell role={profile.role as DashboardRole} name={profile.name} avatarUrl={avatarUrl}><div className="mx-auto max-w-3xl space-y-6"><Link href={`/mentors/${id}`} className="text-sm underline">← Back to mentor profile</Link><header><h1 className="font-headline text-3xl">Request a session with {mentor.profiles.name}</h1><p className="mt-2 text-on-surface-variant">{mentor.headline || mentor.expertise.join(", ") || "Mentor"} · All times shown in UTC</p></header>{slots.error ? <p role="alert" className="rounded border border-outline bg-surface-container p-5">Availability could not be loaded. Refresh to retry.</p> : !slots.data?.length ? <p className="rounded border border-dashed border-outline p-6 text-on-surface-variant">No future sessions are available. Check back later.</p> : <ul className="space-y-4">{slots.data.map(slot => <li key={slot.slot_id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-outline bg-surface-container p-5"><div><p>{formatUtc(slot.starts_at)}</p><p className="mt-1 text-sm text-on-surface-variant">{Math.round((Date.parse(slot.ends_at) - Date.parse(slot.starts_at)) / 60000)} minutes</p></div>{demoEnabled ? <DemoControl id={slot.slot_id} action="request" label="Free Demo Booking" /> : <ConsultationCheckout slot={slot.slot_id} enabled={paymentsEnabled} />}</li>)}</ul>}<p className="text-sm text-on-surface-variant">{demoEnabled ? "Free Demo Booking is available in Testing." : "Test payment must be captured before the request is submitted."} The request remains pending until the mentor responds. You can withdraw a pending request from <Link className="underline" href="/bookings">Mentorship sessions</Link>.</p></div></DashboardShell>;
}
