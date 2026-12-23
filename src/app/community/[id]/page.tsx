import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PublicNavbar } from "@/components/public/public-navbar";
import { PublicFooter } from "@/components/public/public-footer";
import { CommentComposer, ContentActions, LikeControl } from "@/components/community/controls";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { profileSummaries } from "@/lib/profile/summaries";
import { communityStats } from "@/lib/community/data";
import { communityPage, communityUuid } from "@/lib/community/validation";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 20;
const panel = "rounded-xl border border-outline bg-surface-container p-5 md:p-6";

export default async function CommunityThread({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string | string[] }> }) {
  const { id } = await params;
  if (!communityUuid(id)) notFound();
  const page = communityPage((await searchParams).page);
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(`/community/${id}`)}`);
  const { data: profile } = await client.from("profiles").select("onboarding_status").eq("user_id", user.id).maybeSingle();
  if (profile?.onboarding_status !== "complete") redirect("/auth/continue");
  const { data: post, error: postError } = await client.from("posts").select("id,author_id,body,status,created_at").eq("id", id).maybeSingle();
  if (!post && !postError || post?.status !== "published" && !postError) notFound();
  const [{ data: comments, count, error: commentsError }, stats] = await Promise.all([
    client.from("comments").select("id,author_id,body,created_at", { count: "exact" }).eq("post_id", id).eq("status", "published").order("created_at").order("id").range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    post ? communityStats(client, [id], user.id) : Promise.resolve(new Map()),
  ]);
  const authors = await profileSummaries(client, [...(post ? [post.author_id] : []), ...(comments ?? []).map(comment => comment.author_id)]);
  const summary = stats.get(id);
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  return <div className="min-h-screen overflow-x-hidden bg-surface font-body text-on-surface"><PublicNavbar/>
    <main className="mx-auto w-full max-w-[900px] space-y-6 px-4 py-8 md:px-6 lg:py-10"><Link href="/community" className="text-sm text-on-primary-container underline underline-offset-4">← Back to community</Link>
      {postError ? <p role="alert" className={`${panel} text-error`}>This discussion could not be loaded. Refresh to retry.</p> : post && <><article className={panel}><div className="mb-4"><p className="font-medium">{authors.get(post.author_id)?.name || "Community member"}</p><p className="text-xs capitalize text-on-surface-variant">{authors.get(post.author_id)?.role || "member"} · {new Date(post.created_at).toLocaleString("en-IN", { timeZone: "UTC" })} UTC</p></div><ContentActions kind="post" id={post.id} body={post.body} owner={post.author_id === user.id}/><div className="mt-4 border-t border-outline pt-4">{summary?.error ? <p className="text-sm text-on-surface-variant">Like count unavailable.</p> : summary && <LikeControl postId={id} initialLiked={summary.liked} initialCount={summary.likes}/>}</div></article>
        <CommentComposer postId={id}/>
        <section aria-label="Comments" className="space-y-4"><h1 className="font-headline text-2xl">Comments {commentsError ? "" : `(${count ?? 0})`}</h1>{commentsError ? <p role="alert" className={`${panel} text-error`}>Comments could not be loaded. Refresh to retry.</p> : !comments?.length ? <p className={`${panel} text-on-surface-variant`}>No comments yet. Start the discussion.</p> : comments.map(comment => <article key={comment.id} className={panel}><div className="mb-3"><p className="font-medium">{authors.get(comment.author_id)?.name || "Community member"}</p><p className="text-xs capitalize text-on-surface-variant">{authors.get(comment.author_id)?.role || "member"} · {new Date(comment.created_at).toLocaleString("en-IN", { timeZone: "UTC" })} UTC</p></div><ContentActions kind="comment" id={comment.id} body={comment.body} owner={comment.author_id === user.id}/></article>)}</section>
        {!commentsError && pages > 1 && <nav aria-label="Comment pages" className="flex justify-center gap-4 text-sm">{page > 1 && <Link href={`/community/${id}?page=${page - 1}`} className="rounded border border-outline px-4 py-2">Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link href={`/community/${id}?page=${page + 1}`} className="rounded border border-outline px-4 py-2">Next</Link>}</nav>}
      </>}
    </main><PublicFooter/></div>;
}
