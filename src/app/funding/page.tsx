import Link from "next/link";
import { PublicNavbar } from "@/components/public/public-navbar";
import { PublicFooter } from "@/components/public/public-footer";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fundingQuery } from "@/lib/funding/validation";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 9;
type Params = Promise<Record<string, string | string[] | undefined>>;
const input = "min-h-10 w-full rounded border border-outline bg-surface-container-low px-3.5 py-2.5 text-sm text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

export default async function FundingDirectory({ searchParams }: { searchParams: Params }) {
  const filters = fundingQuery(await searchParams);
  const client = await createSupabaseServerClient();
  let query = client.from("funding_opportunities").select("id,title,eligibility,deadline,source_url,source_version,created_at", { count: "exact" }).eq("status", "published");
  if (filters.q) query = query.or(`title.ilike.%${filters.q}%,eligibility.ilike.%${filters.q}%`);
  if (filters.deadline === "open") query = query.gte("deadline", new Date().toISOString());
  if (filters.deadline === "undated") query = query.is("deadline", null);
  query = filters.sort === "title" ? query.order("title").order("id") :
    filters.sort === "deadline" ? query.order("deadline", { ascending: true, nullsFirst: false }).order("id") :
      query.order("created_at", { ascending: false }).order("id");
  const { data, count, error } = await query.range((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE - 1);
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const pageUrl = (page: number) => `/funding?${new URLSearchParams({ ...(filters.q ? { q: filters.q } : {}), deadline: filters.deadline, sort: filters.sort, page: String(page) })}`;
  return <div className="min-h-screen overflow-x-hidden bg-surface font-body text-on-surface"><PublicNavbar/>
    <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-8 px-4 py-10 md:px-6 lg:px-8 lg:py-14">
      <header className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="font-display text-display-lg-mobile lg:text-display-lg">Fuel your next breakthrough.</h1><p className="mt-2 text-body-lg text-on-surface-variant">Explore Admin-curated funding programs and apply on their official external sites.</p></div><span className="rounded-full border border-outline bg-surface-container px-3.5 py-1.5 font-mono text-sm text-on-primary-container tabular-nums">{error ? "Listings unavailable" : `${count ?? 0} published programs`}</span></header>
      <form action="/funding" className="grid gap-3 rounded-xl border border-outline bg-surface-container p-4 md:grid-cols-12 lg:p-5">
        <label className="md:col-span-6"><span className="sr-only">Search programs and eligibility</span><input name="q" type="search" maxLength={80} defaultValue={filters.q} placeholder="Search programs or eligibility" className={input}/></label>
        <label className="md:col-span-3"><span className="sr-only">Deadline filter</span><select name="deadline" defaultValue={filters.deadline} className={input}><option value="all">All deadlines</option><option value="open">Open deadlines</option><option value="undated">No deadline listed</option></select></label>
        <label className="md:col-span-3"><span className="sr-only">Sort programs</span><select name="sort" defaultValue={filters.sort} className={input}><option value="newest">Recently added</option><option value="deadline">Nearest deadline</option><option value="title">Title A–Z</option></select></label>
        <div className="flex flex-wrap gap-3 md:col-span-12"><button className="rounded bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary focus-visible:ring-2 focus-visible:ring-accent">Apply filters</button><Link href="/funding" className="rounded border border-outline px-5 py-2.5 text-sm hover:border-primary">Reset filters</Link></div>
      </form>
      {error ? <p role="alert" className="rounded-xl border border-outline bg-surface-container p-6 text-error">Funding opportunities could not be loaded. Refresh to retry.</p> : !data?.length ? <p className="rounded-xl border border-dashed border-outline bg-surface-container p-8 text-on-surface-variant">No published funding programs match these filters. Try resetting them.</p> : <section aria-label="Published funding programs" className="grid items-stretch gap-6 md:grid-cols-2 lg:grid-cols-3">{data.map(item => <article key={item.id} className="flex min-w-0 flex-col gap-5 rounded-lg border border-outline bg-surface-container p-6 transition-colors hover:border-primary/60"><div className="flex-1"><p className="mb-3 text-xs font-medium uppercase tracking-wide text-accent">Funding program</p><h2 className="font-headline text-xl text-on-surface"><Link href={`/funding/${item.id}`} className="hover:text-on-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{item.title}</Link></h2><p className="mt-3 line-clamp-3 text-sm leading-relaxed text-on-surface-variant">{item.eligibility || "Review the official program page for eligibility."}</p></div><div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline pt-4 text-xs text-on-surface-variant"><span>{item.deadline ? `Deadline ${new Date(item.deadline).toLocaleDateString("en-IN", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" })}` : "Deadline not listed"}</span><Link href={`/funding/${item.id}`} className="font-medium text-on-primary-container underline underline-offset-4">View program</Link></div></article>)}</section>}
      {!error && pages > 1 && <nav aria-label="Funding pages" className="flex items-center justify-center gap-4 text-sm">{filters.page > 1 && <Link href={pageUrl(filters.page - 1)} className="rounded border border-outline px-4 py-2 hover:border-primary">Previous</Link>}<span>Page {filters.page} of {pages}</span>{filters.page < pages && <Link href={pageUrl(filters.page + 1)} className="rounded border border-outline px-4 py-2 hover:border-primary">Next</Link>}</nav>}
    </main><PublicFooter/></div>;
}
