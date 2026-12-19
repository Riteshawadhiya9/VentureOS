import { ProfileAvatar } from "@/components/profile/profile-avatar";
import { ownedAvatarPath } from "@/lib/profile/photo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PublicNavbar } from "@/components/public/public-navbar";
import { PublicFooter } from "@/components/public/public-footer";
import { SessionAction } from "./controls";

export async function MentorProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  const client = await createSupabaseServerClient();
  const [{ data: mentor, error }, { data: { user } }, slots] = await Promise.all([
    client.from("mentor_profiles").select("headline,expertise,profiles!inner(name,bio,location,role,onboarding_status,avatar_path)")
      .eq("user_id", id).eq("profiles.role", "mentor").eq("profiles.onboarding_status", "complete").maybeSingle(),
    client.auth.getUser(),
    client.rpc("get_open_mentor_slots", { p_mentor_id: id, p_limit: 50 }),
  ]);
  if (error) throw new Error("Mentor profile could not be loaded.");
  if (!mentor) notFound();
  return <div className="min-h-screen bg-surface text-on-surface"><PublicNavbar /><main className="mx-auto max-w-[1440px] space-y-8 px-4 py-10 md:px-6 lg:px-8">
    <Link href="/mentors" className="underline">← Mentorship</Link>
    <header className="rounded-xl border border-outline bg-surface-container p-6 lg:p-8"><div className="mb-4"><ProfileAvatar large name={mentor.profiles.name} url={ownedAvatarPath(id, mentor.profiles.avatar_path) ? client.storage.from("avatars").getPublicUrl(mentor.profiles.avatar_path!).data.publicUrl : null}/></div><h1 className="font-display text-display-lg-mobile lg:text-display-lg">{mentor.profiles.name}</h1><p className="mt-3 text-on-surface-variant">{mentor.headline || "Mentor"}</p>{mentor.profiles.location && <p className="mt-2 text-sm">{mentor.profiles.location}</p>}</header>
    <div className="grid gap-8 lg:grid-cols-12">
      <section className="space-y-5 rounded-xl border border-outline bg-surface-container p-6 lg:col-span-8"><h2 className="font-headline text-xl">Biography &amp; expertise</h2><p className="whitespace-pre-wrap text-on-surface-variant">{mentor.profiles.bio || "No biography added yet."}</p><div className="flex flex-wrap gap-2">{mentor.expertise.map(tag => <span key={tag} className="rounded-full border border-outline px-3 py-1">{tag}</span>)}</div>{user?.id === id && <Link href="/settings" className="inline-block text-sm underline">Update your mentor profile</Link>}</section>
      <section className="space-y-4 rounded-xl border border-outline bg-surface-container p-6 lg:col-span-4"><h2 className="font-headline text-xl">Request a session</h2><p className="text-sm text-on-surface-variant">Times are UTC. Requests remain pending until the mentor responds.</p>
        {slots.error ? <p role="alert">Availability could not be loaded. Refresh to retry.</p> : !slots.data?.length ? <p className="text-on-surface-variant">No upcoming availability.</p> : slots.data.map(slot => <div key={slot.slot_id} className="space-y-3 border-t border-outline py-4"><p className="text-sm">{new Date(slot.starts_at).toLocaleString("en-GB", { timeZone: "UTC" })} UTC</p><p className="text-xs">{Math.round((Date.parse(slot.ends_at) - Date.parse(slot.starts_at)) / 60000)} minutes</p>{user && user.id !== id ? <SessionAction action="request" id={slot.slot_id} label="Request session" /> : !user ? <Link href={`/sign-in?next=${encodeURIComponent(`/mentors/${id}/book`)}`} className="underline">Sign in to book</Link> : <Link href="/bookings" className="underline">Manage availability</Link>}</div>)}
      </section>
    </div>
    <Link href="/bookings" className="inline-block underline">My sessions</Link>
  </main><PublicFooter /></div>;
}
