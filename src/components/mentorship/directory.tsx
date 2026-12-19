import { ProfileAvatar } from "@/components/profile/profile-avatar";
import { ownedAvatarPath } from "@/lib/profile/photo";
import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PublicNavbar } from "@/components/public/public-navbar";
import { PublicFooter } from "@/components/public/public-footer";

const PAGE_SIZE = 9;
type Params = Record<string, string | string[] | undefined>;

export async function MentorDirectory({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const value = (key: string, max = 80) => typeof params[key] === "string" ? params[key].trim().slice(0, max) : "";
  const q = value("q");
  const expertise = value("expertise");
  // The approved schema has no standalone industry column. Industry matching
  // therefore uses public mentor profile text/tags without inventing data.
  const industry = value("industry");
  const page = Math.max(1, Number.parseInt(value("page", 4) || "1", 10) || 1);
  const client = await createSupabaseServerClient();
  const [mentorResult, slotResult] = await Promise.all([
    client.from("mentor_profiles").select("user_id,headline,expertise,profiles!inner(name,bio,role,onboarding_status,location,avatar_path)")
      .eq("profiles.role", "mentor").eq("profiles.onboarding_status", "complete").order("user_id").limit(500),
    client.rpc("get_open_mentor_slots", { p_limit: 200 }),
  ]);
  const error = mentorResult.error || slotResult.error;
  const available = new Set((slotResult.data ?? []).map(slot => slot.mentor_id));
  const needle = q.toLocaleLowerCase();
  const industryNeedle = industry.toLocaleLowerCase();
  const mentors = (mentorResult.data ?? []).filter(mentor => {
    const searchable = [mentor.profiles.name, mentor.profiles.bio, mentor.profiles.location, mentor.headline, ...mentor.expertise].filter(Boolean).join(" ").toLocaleLowerCase();
    const expertiseMatches = !expertise || mentor.expertise.some(tag => tag.toLocaleLowerCase() === expertise.toLocaleLowerCase());
    const industryMatches = !industryNeedle || searchable.includes(industryNeedle);
    return (!needle || searchable.includes(needle)) && expertiseMatches && industryMatches && (value("available") !== "1" || available.has(mentor.user_id));
  });
  const pages = Math.max(1, Math.ceil(mentors.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const visible = mentors.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const tags = [...new Set((mentorResult.data ?? []).flatMap(mentor => mentor.expertise))].sort((a, b) => a.localeCompare(b));
  const link = (target: number) => {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    if (expertise) query.set("expertise", expertise);
    if (industry) query.set("industry", industry);
    if (value("available") === "1") query.set("available", "1");
    query.set("page", String(target));
    return `/mentors?${query.toString()}`;
  };

  return <div className="min-h-screen bg-surface text-on-surface"><PublicNavbar /><main className="mx-auto max-w-[1440px] space-y-8 px-4 py-10 md:px-6 lg:px-8">
    <header className="space-y-2"><h1 className="font-display text-display-lg-mobile lg:text-display-lg">Learn from people who have built before.</h1><p className="max-w-3xl text-on-surface-variant">Discover experienced mentors and request a session from their published availability.</p></header>
    <form action="/mentors" className="grid gap-4 rounded-xl border border-outline bg-surface-container p-5 md:grid-cols-2 lg:grid-cols-4">
      <label className="text-sm">Search mentors<input name="q" type="search" defaultValue={q} placeholder="Name, expertise, company or keyword" className="mt-2 w-full rounded border border-outline bg-surface-container-low p-3" /></label>
      <label className="text-sm">Expertise<select name="expertise" defaultValue={expertise} className="mt-2 w-full rounded border border-outline bg-surface-container-low p-3"><option value="">All expertise</option>{tags.map(tag => <option key={tag} value={tag}>{tag}</option>)}</select></label>
      <label className="text-sm">Industry keyword<input name="industry" defaultValue={industry} placeholder="Search profile text and tags" className="mt-2 w-full rounded border border-outline bg-surface-container-low p-3" /></label>
      <div className="flex flex-wrap items-end gap-3"><label className="flex items-center gap-2 py-3 text-sm"><input type="checkbox" name="available" value="1" defaultChecked={value("available") === "1"} className="accent-primary" />Available now</label><button className="rounded bg-primary px-5 py-3 text-on-primary">Search</button><Link href="/mentors" className="py-3 underline">Reset</Link></div>
    </form>
    {error ? <p role="alert" className="rounded border border-outline bg-surface-container p-5">Mentors could not be loaded. Refresh to retry.</p>
      : visible.length === 0 ? <p className="rounded border border-dashed border-outline bg-surface-container p-8 text-on-surface-variant">No mentors match these filters. Try a broader search.</p>
      : <section aria-label="Mentor results" className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{visible.map(mentor => <article key={mentor.user_id} className="flex flex-col gap-4 rounded-lg border border-outline bg-surface-container p-6">
        <div className="flex items-start gap-3"><ProfileAvatar name={mentor.profiles.name} url={ownedAvatarPath(mentor.user_id, mentor.profiles.avatar_path) ? client.storage.from("avatars").getPublicUrl(mentor.profiles.avatar_path!).data.publicUrl : null}/><div><h2 className="font-headline text-xl">{mentor.profiles.name}</h2><p className="mt-2 text-on-surface-variant">{mentor.headline || mentor.profiles.bio || "Mentor profile"}</p>{mentor.profiles.location && <p className="mt-2 text-sm text-on-surface-variant">{mentor.profiles.location}</p>}</div></div>
        <div className="flex flex-wrap gap-2">{mentor.expertise.map(tag => <span key={tag} className="rounded-full border border-outline px-3 py-1 text-sm">{tag}</span>)}</div>
        <p className="text-sm">{available.has(mentor.user_id) ? <span className="text-on-primary-container">Upcoming availability</span> : <span className="text-on-surface-variant">No upcoming slots</span>}</p>
        <Link href={`/mentors/${mentor.user_id}`} className="mt-auto inline-flex w-fit rounded bg-primary px-4 py-2 text-on-primary">View profile</Link>
      </article>)}</section>}
    {!error && mentors.length > PAGE_SIZE && <nav aria-label="Mentor result pages" className="flex flex-wrap items-center justify-center gap-4"><span className="text-sm text-on-surface-variant">Page {currentPage} of {pages}</span>{currentPage > 1 && <Link className="rounded border border-outline px-4 py-2" href={link(currentPage - 1)}>Previous</Link>}{currentPage < pages && <Link className="rounded border border-outline px-4 py-2" href={link(currentPage + 1)}>Next</Link>}</nav>}
  </main><PublicFooter /></div>;
}
