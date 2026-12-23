import Link from "next/link";
import { redirect } from "next/navigation";
import { PublicNavbar } from "@/components/public/public-navbar";
import { PublicFooter } from "@/components/public/public-footer";
import { ContentActions, LikeControl, PostComposer } from "@/components/community/controls";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { profileSummaries } from "@/lib/profile/summaries";
import { communityStats } from "@/lib/community/data";
import { communityPage } from "@/lib/community/validation";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 8;
const panel = "rounded-xl border border-outline bg-surface-container p-5 md:p-6";

export default async function CommunityFeed({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const page = communityPage((await searchParams).page);
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/sign-in?next=%2Fcommunity");
  const { data: profile } = await client.from("profiles").select("onboarding_status").eq("user_id", user.id).maybeSingle();
  if (profile?.onboarding_status !== "complete") redirect("/auth/continue");
  const { data: posts, count, error } = await client.from("posts")
    .select("id,author_id,body,created_at", { count: "exact" })
    .eq("status", "published").order("created_at", { ascending: false }).order("id", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  const authors = await profileSummaries(client, (posts ?? []).map(post => post.author_id));
  const stats = posts?.length ? await communityStats(client, posts.map(post => post.id), user.id) : new Map();
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  return <div className="min-h-screen overflow-x-hidden bg-surface font-body text-on-surface"><PublicNavbar/>
    <main className="mx-auto grid w-full max-w-[1280px] gap-6 px-4 py-8 md:px-6 lg:grid-cols-12 lg:gap-8 lg:px-8 lg:py-10">
      <div className="min-w-0 space-y-6 lg:col-span-8">
        <header><p className="text-xs font-medium uppercase tracking-wide text-accent">VentureOS community</p><h1 className="mt-2 font-display text-3xl md:text-4xl">Build in good company.</h1><p className="mt-2 text-on-surface-variant">Share progress, ask questions, and connect through conversation.</p></header>
        <PostComposer/>
        {error ? <p role="alert" className={`${panel} text-error`}>Community posts could not be loaded. Refresh to try again.</p> : !posts?.length ? <p className={`${panel} text-on-surface-variant`}>No published posts on this page yet. Start the conversation.</p> : <section aria-label="Community posts" className="space-y-5">{posts.map(post => {
          const summary = stats.get(post.id);
          return <article key={post.id} className={panel}><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><p className="font-medium">{authors.get(post.author_id)?.name || "Community member"}</p><p className="text-xs capitalize text-on-surface-variant">{authors.get(post.author_id)?.role || "member"} · {new Date(post.created_at).toLocaleString("en-IN", { timeZone: "UTC" })} UTC</p></div><Link href={`/community/${post.id}`} className="text-sm text-on-primary-container underline underline-offset-4">Open discussion</Link></div>
            <ContentActions kind="post" id={post.id} body={post.body} owner={post.author_id === user.id}/>
            <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-outline pt-4">{summary?.error ? <span className="text-sm text-on-surface-variant">Engagement unavailable</span> : summary && <><LikeControl postId={post.id} initialLiked={summary.liked} initialCount={summary.likes}/><Link href={`/community/${post.id}`} className="text-sm text-on-primary-container underline underline-offset-4">{summary.comments} {summary.comments === 1 ? "comment" : "comments"}</Link></>}</div>
          </article>;
        })}</section>}
        {!error && pages > 1 && <nav aria-label="Community pages" className="flex items-center justify-center gap-4 text-sm">{page > 1 && <Link href={`/community?page=${page - 1}`} className="rounded border border-outline px-4 py-2 hover:border-primary">Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link href={`/community?page=${page + 1}`} className="rounded border border-outline px-4 py-2 hover:border-primary">Next</Link>}</nav>}
      </div>
      <aside className="space-y-5 lg:col-span-4"><section className={panel}><h2 className="font-headline text-xl">Community guidelines</h2><p className="mt-3 text-sm leading-relaxed text-on-surface-variant">Share useful, respectful startup discussions. Do not post private documents or personal financial advice. Report content that needs moderator review.</p></section><section className={panel}><h2 className="font-headline text-xl">Your workspace</h2><div className="mt-3 flex flex-col gap-2 text-sm"><Link href="/connections" className="text-on-primary-container underline">Connections</Link><Link href="/notifications" className="text-on-primary-container underline">Notifications</Link></div></section></aside>
    </main><PublicFooter/></div>;
}
