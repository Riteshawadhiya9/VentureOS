import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { PublicNavbar } from "@/components/public/public-navbar";
import { PublicFooter } from "@/components/public/public-footer";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { logoUrl } from "@/lib/startups/server";

export const dynamic = "force-dynamic";
const SIZE = 12;
const input = "w-full rounded-md border border-outline bg-surface-container-low px-3.5 py-2.5 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary";
type Params = { q?:string; industry?:string; stage?:string; location?:string; sort?:string; page?:string };
function url(params: Params, page: number) { const next = new URLSearchParams(); for(const [k,v] of Object.entries({...params,page:String(page)})) if(v) next.set(k,v); return `/startups?${next}`; }
export default async function StartupsPage({searchParams}:{searchParams:Promise<Params>}) {
  const params = await searchParams;
  const client = await createSupabaseServerClient();
  const page = Math.max(1,Math.min(10000,Number.parseInt(params.page ?? "1",10) || 1));
  const search = (params.q ?? "").trim().replace(/[^\p{L}\p{N} -]/gu,"").slice(0,80);
  const facets = await client.from("startups").select("industry,stage,location").eq("status","published").limit(1000);
  const options = (key:"industry"|"stage"|"location") => [...new Set((facets.data ?? []).map(x=>x[key]).filter((x):x is string=>!!x))].sort();
  let query = client.from("startups").select("id,slug,name,tagline,description,industry,stage,location,logo_path,verified_at,created_at",{count:"exact"}).eq("status","published");
  if (search) query = query.or(`name.ilike.%${search}%,tagline.ilike.%${search}%,description.ilike.%${search}%`);
  for(const key of ["industry","stage","location"] as const) if(params[key]) query = query.eq(key,params[key]);
  query = params.sort === "name" ? query.order("name").order("id") : query.order("created_at",{ascending:false}).order("id");
  const {data,error,count} = await query.range((page-1)*SIZE,page*SIZE-1);
  const maxPage = Math.max(1,Math.ceil((count ?? 0)/SIZE));
  if (!error && page > maxPage) redirect(url(params,maxPage));
  const rows = await Promise.all((data ?? []).map(async row => ({...row,logoUrl:await logoUrl(client,row.logo_path)})));
  const total = count ?? 0;
  return <div className="min-h-screen bg-surface font-body text-on-surface"><PublicNavbar/><main className="mx-auto max-w-[1440px] space-y-8 px-4 py-10 md:px-6 lg:px-8 lg:py-14"><header><h1 className="font-display text-display-lg-mobile lg:text-display-lg">Discover the next big thing.</h1><p className="mt-2 text-on-surface-variant">Explore published ventures across the VentureOS ecosystem.</p></header>
    <form method="get" className="grid gap-3 rounded-xl border border-outline bg-surface-container p-4 md:grid-cols-12 lg:p-5"><label className="text-sm md:col-span-5">Search startups<input type="search" name="q" defaultValue={params.q ?? ""} maxLength={80} placeholder="Name or keywords" className={`mt-2 ${input}`}/></label>{(["industry","stage","location"] as const).map(key=><label key={key} className="text-sm capitalize md:col-span-2">{key}<select name={key} defaultValue={params[key] ?? ""} className={`mt-2 ${input}`}><option value="">All {key === "industry" ? "industries" : key === "stage" ? "stages" : "locations"}</option>{options(key).map(value=><option key={value} value={value}>{value}</option>)}</select></label>)}<label className="text-sm md:col-span-1">Sort<select name="sort" defaultValue={params.sort ?? "recent"} className={`mt-2 ${input}`}><option value="recent">Newest</option><option value="name">Name</option></select></label><div className="flex items-end gap-3 md:col-span-12"><button className="rounded bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary">Apply filters</button><Link href="/startups" className="rounded border border-outline px-5 py-2.5 text-sm">Clear</Link></div></form>
    {facets.error || error ? <div role="alert" className="rounded-xl border border-outline bg-surface-container p-8 text-error">Startups could not be loaded. Refresh to try again.</div> : <><p className="text-sm text-on-surface-variant" role="status">{total.toLocaleString()} published {total===1 ? "startup":"startups"} found</p>{!rows.length ? <div className="rounded-xl border border-outline bg-surface-container p-10 text-on-surface-variant">No published startups match these filters.</div> : <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{rows.map(row=><article key={row.id} className="flex flex-col overflow-hidden rounded-xl border border-outline bg-surface-container"><div className="flex h-36 items-center justify-center bg-surface-container-high">{row.logoUrl ? <Image src={row.logoUrl} alt={`${row.name} logo`} width={144} height={144} unoptimized className="h-24 w-24 rounded-xl object-cover"/> : <span aria-hidden="true" className="font-headline text-4xl text-on-primary-container">{row.name.charAt(0)}</span>}</div><div className="flex flex-1 flex-col gap-3 p-5"><div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-headline text-xl font-semibold">{row.name}</h2>{row.verified_at && <span className="mt-1 inline-flex rounded-full border border-accent/40 bg-accent-container px-2 py-0.5 text-xs text-on-accent-container">Verified startup</span>}</div><span className="rounded-full border border-outline bg-primary-container px-2 py-1 text-xs text-on-primary-container">{row.stage ?? "Venture"}</span></div><p className="line-clamp-3 text-sm leading-relaxed text-on-surface-variant">{row.tagline || row.description || "Explore this venture."}</p><p className="mt-auto text-xs text-on-surface-variant">{[row.industry,row.location].filter(Boolean).join(" · ")}</p><Link href={`/startups/${row.slug}`} className="text-sm font-medium text-on-primary-container underline">View startup →</Link></div></article>)}</div>}<nav aria-label="Startup pages" className="flex items-center justify-between gap-3 text-sm"><span>Page {page} of {Math.max(1,Math.ceil(total/SIZE))}</span><div className="flex gap-3">{page>1 && <Link href={url(params,page-1)} className="rounded border border-outline px-4 py-2">Previous</Link>}{page*SIZE<total && <Link href={url(params,page+1)} className="rounded border border-outline px-4 py-2">Next</Link>}</div></nav></>}
  </main><PublicFooter/></div>;
}
