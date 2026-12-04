import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PublicNavbar } from "@/components/public/public-navbar";
import { PublicFooter } from "@/components/public/public-footer";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
type Filters = {q?:string;sector?:string;stage?:string;page?:string};
const SIZE = 12;
const field = "mt-2 w-full rounded border border-outline bg-surface-container-low px-3 py-2.5 text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary";

export default async function Investors({searchParams}:{searchParams:Promise<Filters>}) {
  const filters = await searchParams;
  const page = Math.max(1,Math.min(10000,Number.parseInt(filters.page ?? "1",10) || 1));
  const client = await createSupabaseServerClient();
  const facets = await client.from("investor_profiles").select("sectors,stages").limit(1000);
  const sectors = [...new Set((facets.data ?? []).flatMap(row=>row.sectors))].sort();
  const stages = [...new Set((facets.data ?? []).flatMap(row=>row.stages))].sort();
  let matchingIds: string[] | null = null;
  if (filters.sector || filters.stage) {
    let focused = client.from("investor_profiles").select("user_id");
    if (filters.sector) focused = focused.contains("sectors",[filters.sector]);
    if (filters.stage) focused = focused.contains("stages",[filters.stage]);
    const matches = await focused.limit(1000);
    if (matches.error) throw new Error("Investor filters could not be loaded.");
    matchingIds = (matches.data ?? []).map(row=>row.user_id);
  }
  let query = client.from("profiles").select("user_id,name,bio,location,avatar_path,created_at,investor_profiles(thesis,sectors,stages,verified_at)",{count:"exact"}).eq("role","investor").eq("onboarding_status","complete");
  const search = (filters.q ?? "").trim().replace(/[%,()]/g,"").slice(0,80);
  if (search) query = query.ilike("name",`%${search}%`);
  if (matchingIds) query = query.in("user_id",matchingIds.length ? matchingIds : ["00000000-0000-0000-0000-000000000000"]);
  const {data,error,count} = await query.order("created_at",{ascending:false}).order("user_id").range((page-1)*SIZE,page*SIZE-1);
  const total = count ?? 0;
  const pages = Math.max(1,Math.ceil(total/SIZE));
  const pageUrl = (number:number) => {const next = new URLSearchParams(); for(const [key,value] of Object.entries({...filters,page:String(number)})) if(value) next.set(key,value); return `/investors?${next}`;};
  if (!error && page > pages) redirect(pageUrl(pages));
  return <div className="min-h-screen bg-surface font-body text-on-surface"><PublicNavbar/><main className="mx-auto max-w-[1440px] space-y-8 px-4 py-10 md:px-6 lg:px-8 lg:py-14">
    <header><h1 className="font-display text-display-lg-mobile lg:text-display-lg">Find the right people to back your vision.</h1><p className="mt-2 text-on-surface-variant">Discover investors whose preferences match your stage and sector.</p></header>
    <form method="get" className="grid gap-4 rounded-xl border border-outline bg-surface-container p-4 md:grid-cols-12 lg:p-5"><label className="text-sm md:col-span-5">Search investors<input name="q" type="search" maxLength={80} defaultValue={filters.q ?? ""} placeholder="Search investor names" className={field}/></label><label className="text-sm md:col-span-3">Sector<select name="sector" defaultValue={filters.sector ?? ""} className={field}><option value="">All sectors</option>{sectors.map(value=><option key={value} value={value}>{value}</option>)}</select></label><label className="text-sm md:col-span-3">Preferred stage<select name="stage" defaultValue={filters.stage ?? ""} className={field}><option value="">All stages</option>{stages.map(value=><option key={value} value={value}>{value}</option>)}</select></label><div className="flex items-end gap-3 md:col-span-12"><button className="rounded bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary">Apply filters</button><Link href="/investors" className="rounded border border-outline px-5 py-2.5 text-sm">Clear</Link></div></form>
    {facets.error || error ? <p role="alert" className="rounded border border-outline bg-surface-container p-8 text-error">Investors could not be loaded. Refresh to retry.</p> : <><p role="status" className="text-sm text-on-surface-variant">{total} {total===1?"investor":"investors"} found</p>{!data?.length ? <p className="rounded border border-dashed border-outline bg-surface-container p-10 text-on-surface-variant">No investor profiles match these filters.</p> : <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{data.map(row=>{
      const detail = row.investor_profiles;
      const avatar = row.avatar_path?.startsWith(`${row.user_id}/`) ? client.storage.from("avatars").getPublicUrl(row.avatar_path).data.publicUrl : null;
      return <article key={row.user_id} className="flex flex-col gap-4 rounded-xl border border-outline bg-surface-container p-5"><div className="flex items-start gap-4">{avatar ? <Image src={avatar} width={64} height={64} unoptimized alt="" className="h-16 w-16 rounded-lg object-cover"/> : <div aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-primary-container font-headline text-2xl text-on-primary-container">{row.name?.charAt(0) || "I"}</div>}<div className="min-w-0"><h2 className="font-headline text-xl font-semibold">{row.name || "Investor"}</h2><p className="text-sm text-on-surface-variant">{row.location || "Location not listed"}</p>{detail?.verified_at && <p className="mt-1 text-xs text-accent">Verified</p>}</div></div><p className="line-clamp-3 min-h-12 text-sm text-on-surface-variant">{detail?.thesis || row.bio || "Investment thesis not added yet."}</p><div className="flex flex-wrap gap-2 text-xs text-on-primary-container">{(detail?.sectors ?? []).slice(0,3).map(value=><span key={value} className="rounded border border-outline bg-primary-container px-2 py-1">{value}</span>)}{(detail?.stages ?? []).slice(0,2).map(value=><span key={value} className="rounded border border-outline px-2 py-1">{value}</span>)}</div><Link href={`/investors/${row.user_id}`} className="mt-auto text-sm font-semibold text-on-primary-container underline">View profile →</Link></article>;
    })}</div>}<nav aria-label="Investor pages" className="flex items-center justify-between text-sm"><span>Page {page} of {pages}</span><div className="flex gap-3">{page>1 && <Link href={pageUrl(page-1)} className="rounded border border-outline px-4 py-2">Previous</Link>}{page<pages && <Link href={pageUrl(page+1)} className="rounded border border-outline px-4 py-2">Next</Link>}</div></nav></>}
  </main><PublicFooter/></div>;
}
