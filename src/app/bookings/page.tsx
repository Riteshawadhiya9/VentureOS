import { DemoHistory } from "@/components/mentorship/demo-history";
import { demoBookingConfigured } from "@/lib/mentorship/demo";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import type { DashboardRole } from "@/lib/dashboard/types";
import { AvailabilityForm, SessionAction } from "@/components/mentorship/controls";

const time = (value: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(value)) + " UTC";

export default async function BookingsPage() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/sign-in?next=%2Fbookings");
  if (!user.email_confirmed_at) redirect("/verify-email");
  const { data: profile, error: profileError } = await client.from("profiles").select("name,role,onboarding_status,avatar_path").eq("user_id", user.id).maybeSingle();
  if (profileError) throw new Error("Your profile could not be loaded.");
  if (!profile || profile.onboarding_status !== "complete") redirect("/onboarding/role");
  if (!["founder", "investor", "mentor", "talent"].includes(profile.role)) redirect("/admin");
  const mentor = profile.role === "mentor";
  const { data: bookings, error } = await client.from("bookings").select("id,status,requester_id,meeting_note,mentor_slots(id,mentor_id,starts_at,ends_at)").order("created_at", { ascending: false }).limit(100);
  const slots = mentor ? await client.from("mentor_slots").select("id,starts_at,ends_at,status").eq("mentor_id", user.id).eq("status", "available").gte("starts_at", new Date().toISOString()).order("starts_at").limit(100) : { data: [], error: null };
  const avatarUrl = profile.avatar_path?.startsWith(`${user.id}/`) ? client.storage.from("avatars").getPublicUrl(profile.avatar_path).data.publicUrl : null;
  return <DashboardShell role={profile.role as DashboardRole} name={profile.name} avatarUrl={avatarUrl}><div className="space-y-8">{demoBookingConfigured() && <DemoHistory userId={user.id}/>}<header><h1 className="font-headline text-3xl">Mentorship sessions</h1><p className="mt-2 text-on-surface-variant">Manage your requests and session history. All times are UTC.</p><div className="mt-4 flex gap-4"><Link href="/mentors" className="underline">Discover mentors</Link><Link href="/settings" className="underline">Edit your profile</Link></div></header>{mentor && <AvailabilityForm />}{mentor && <section className="space-y-4"><h2 className="font-headline text-xl">Your availability</h2>{slots.error ? <p role="alert">Availability could not be loaded.</p> : !slots.data?.length ? <p>No future slots published.</p> : slots.data.map(slot => <article key={slot.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-outline bg-surface-container p-5"><p>{time(slot.starts_at)} – {time(slot.ends_at)}</p><SessionAction id={slot.id} action="hide_slot" label="Withdraw availability" /></article>)}</section>}<section className="space-y-4"><h2 className="font-headline text-xl">Booking history</h2>{error ? <p role="alert">Bookings could not be loaded. Refresh to retry.</p> : !bookings?.length ? <p>No booking requests yet.</p> : bookings.map(booking => <article key={booking.id} className="space-y-4 rounded-xl border border-outline bg-surface-container p-5"><p>{booking.mentor_slots ? time(booking.mentor_slots.starts_at) : "Schedule unavailable"}<span className="ml-3 capitalize text-on-primary-container">{booking.status}</span></p>{booking.meeting_note && <p className="whitespace-pre-wrap text-sm text-on-surface-variant">{booking.meeting_note}</p>}<div className="flex flex-wrap gap-3">{mentor && booking.mentor_slots?.mentor_id === user.id && booking.status === "requested" && <><SessionAction action="accept" id={booking.id} label="Accept" /><SessionAction action="decline" id={booking.id} label="Decline" /></>}{["requested", "accepted"].includes(booking.status) && <SessionAction action="cancel" id={booking.id} label="Cancel session" />}{mentor && booking.mentor_slots?.mentor_id === user.id && booking.status === "accepted" && Date.parse(booking.mentor_slots.ends_at) <= Date.now() && <SessionAction action="complete" id={booking.id} label="Mark completed" />}</div></article>)}</section></div></DashboardShell>;
}
