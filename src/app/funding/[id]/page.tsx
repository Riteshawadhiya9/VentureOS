import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicNavbar } from "@/components/public/public-navbar";
import { PublicFooter } from "@/components/public/public-footer";
import { FundingControls } from "@/components/funding/controls";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { officialFundingUrl, type FundingStatus } from "@/lib/funding/validation";

export const dynamic = "force-dynamic";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function FundingDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.test(id)) notFound();
  const client = await createSupabaseServerClient();
  const { data: item, error } = await client.from("funding_opportunities").select("id,title,eligibility,deadline,source_url,source_version").eq("id", id).eq("status", "published").maybeSingle();
  if (!item && !error) notFound();
  const { data: { user } } = await client.auth.getUser();
  const tracking = user && item ? await client.from("funding_tracking").select("status").eq("user_id", user.id).eq("opportunity_id", id).maybeSingle() : null;
  let officialUrl: string | null = null;
  if (item) { try { officialUrl = officialFundingUrl(item.source_url); } catch { /* Hide malformed legacy links. */ } }
  return <div className="min-h-screen overflow-x-hidden bg-surface font-body text-on-surface"><PublicNavbar/><main className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-4 py-10 md:px-6 lg:px-8">
    <Link href="/funding" className="inline-flex w-fit items-center gap-2 text-on-surface-variant hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"><span aria-hidden="true" className="material-symbols-outlined text-[18px]">arrow_back</span>Back to Funding Opportunities</Link>
    {error ? <p role="alert" className="rounded-xl border border-outline bg-surface-container p-6 text-error">This program could not be loaded. Refresh to retry.</p> : item && <>
      <section className="flex flex-col justify-between gap-6 rounded-xl border border-outline bg-surface-container p-6 lg:flex-row lg:items-start lg:p-8"><div className="min-w-0 space-y-3"><span className="inline-block rounded-full bg-primary-container px-3 py-1 text-xs font-medium text-on-primary-container">Published program</span><h1 className="font-headline text-headline-lg text-balance text-on-surface">{item.title}</h1><p className="text-sm text-on-surface-variant">Source: {officialUrl ? new URL(officialUrl).hostname : "Link unavailable"}</p></div><div className="flex shrink-0 flex-col gap-3">{officialUrl ? <a href={officialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded bg-primary px-5 py-2.5 font-medium text-on-primary hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent">Apply on official external site <span aria-hidden="true" className="material-symbols-outlined text-[18px]">open_in_new</span></a> : <p role="alert" className="text-sm text-error">Official link is unavailable. Contact an administrator.</p>}<p className="text-xs text-on-surface-variant">You will leave VentureOS. Applications are submitted and managed by the external program.</p></div></section>
      <div className="grid gap-6 lg:grid-cols-12"><section className="space-y-5 rounded-lg border border-outline bg-surface-container p-6 lg:col-span-8"><h2 className="font-headline text-headline-sm">Program and eligibility</h2><p className="whitespace-pre-wrap text-body-md leading-relaxed text-on-surface-variant">{item.eligibility || "See the official source for current eligibility."}</p><p className="border-t border-outline pt-4 text-xs text-on-surface-variant">Source reference: {item.source_version || "Not recorded"}. Verify current terms on the official site before applying.</p></section><aside className="space-y-5 rounded-lg border border-outline bg-surface-container p-6 lg:col-span-4"><h2 className="font-headline text-headline-sm">Your opportunity</h2><p className="text-sm text-on-surface-variant">{item.deadline ? `Listed deadline: ${new Date(item.deadline).toLocaleDateString("en-IN", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" })} (UTC)` : "No deadline listed. Check the official site."}</p>{tracking?.error ? <p role="alert" className="text-sm text-error">Your saved status could not be loaded.</p> : user ? <FundingControls key={id} id={id} saved={Boolean(tracking?.data)} status={(tracking?.data?.status as FundingStatus) ?? null}/> : <p className="text-sm text-on-surface-variant"><Link href={`/sign-in?next=${encodeURIComponent(`/funding/${id}`)}`} className="text-on-primary-container underline">Sign in</Link> to save and track this program.</p>}</aside></div>
    </>}
  </main><PublicFooter/></div>;
}
