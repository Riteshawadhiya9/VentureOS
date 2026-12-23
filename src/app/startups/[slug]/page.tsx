import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicNavbar } from "@/components/public/public-navbar";
import { PublicFooter } from "@/components/public/public-footer";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { logoUrl } from "@/lib/startups/server";
import { safeStartupWebsite } from "@/lib/startups/website";
import { StartupAction } from "@/components/network/action-controls";
import { DeckRequest } from "@/components/pitch-decks/deck-controls";
export const dynamic = "force-dynamic";
export default async function StartupDetails({params}:{params:Promise<{slug:string}>}) {
  const {slug} = await params;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) notFound();
  const client = await createSupabaseServerClient();
  const {data,error} = await client.from("startups").select("id,name,tagline,description,industry,stage,location,website,team_size,logo_path,verified_at,created_at,owner_id").eq("slug",slug).eq("status","published").maybeSingle();
  if (error) throw new Error("Startup details could not be loaded.");
  if (!data) notFound();
  const website = safeStartupWebsite(data.website);
  const [{data:owner},signed] = await Promise.all([client.from("profile_summaries").select("name").eq("user_id",data.owner_id).maybeSingle(),logoUrl(client,data.logo_path)]);
  const {data:{user}} = await client.auth.getUser();
  const {data:viewer} = user ? await client.from("profiles").select("role,onboarding_status").eq("user_id",user.id).maybeSingle() : {data:null};
  const investor = viewer?.role === "investor" && viewer.onboarding_status === "complete";
  const [saved,interest] = investor && user ? await Promise.all([
    client.from("saved_items").select("entity_id").eq("user_id",user.id).eq("entity_type","startup").eq("entity_id",data.id).maybeSingle(),
    client.from("investment_interests").select("status").eq("investor_id",user.id).eq("startup_id",data.id).maybeSingle(),
  ]) : [null,null];
  const deck = investor ? await client.rpc("get_requestable_pitch_deck", { p_startup_id: data.id }) : null;
  return <div className="min-h-screen bg-surface font-body text-on-surface"><PublicNavbar/><main className="mx-auto max-w-[1440px] space-y-8 px-4 py-8 md:px-6 lg:px-8 lg:py-12"><nav aria-label="Breadcrumb"><Link href="/startups" className="text-sm text-on-surface-variant hover:text-on-surface">← Explore Startups</Link></nav><header className="rounded-xl border border-outline bg-surface-container p-6 md:p-8"><div className="flex flex-col gap-6 sm:flex-row sm:items-center">{signed ? <Image src={signed} alt={`${data.name} logo`} width={96} height={96} unoptimized className="h-24 w-24 rounded-xl border border-outline object-cover"/> : <div aria-hidden="true" className="flex h-24 w-24 items-center justify-center rounded-xl border border-outline bg-primary-container font-headline text-4xl text-on-primary-container">{data.name.charAt(0)}</div>}<div><h1 className="font-display text-display-lg-mobile lg:text-display-lg">{data.name}</h1>{data.verified_at && <span className="mt-2 inline-flex rounded-full border border-accent/40 bg-accent-container px-2.5 py-1 text-xs text-on-accent-container">Verified startup</span>}<p className="mt-2 text-on-surface-variant">{data.tagline}</p><p className="mt-3 text-sm text-on-primary-container">{[data.stage,data.industry].filter(Boolean).join(" · ")}</p></div></div></header><div className="grid gap-6 lg:grid-cols-12"><section className="rounded-xl border border-outline bg-surface-container p-6 lg:col-span-8 lg:p-8"><h2 className="font-headline text-2xl">Company overview</h2><p className="mt-5 whitespace-pre-wrap leading-relaxed text-on-surface-variant">{data.description || "No description provided."}</p></section><aside className="rounded-xl border border-outline bg-surface-container p-6 lg:col-span-4"><h2 className="font-headline text-xl">At a glance</h2><dl className="mt-5 space-y-4 text-sm">{[["Industry",data.industry],["Stage",data.stage],["Location",data.location],["Team size",data.team_size?.toString()],["Founder",owner?.name]].map(([label,value])=><div key={label} className="border-b border-outline pb-3"><dt className="text-on-surface-variant">{label}</dt><dd className="mt-1">{value || "Not provided"}</dd></div>)}</dl>{website && <a href={website} target="_blank" rel="noopener noreferrer" className="mt-5 inline-block text-sm text-on-primary-container underline">Visit website ↗</a>}{investor && <div className="mt-6 space-y-3 border-t border-outline pt-5"><h3 className="font-headline text-lg">Investor actions</h3>{saved?.error || interest?.error ? <p role="alert" className="text-sm text-error">Your saved state could not be loaded. Refresh to try again.</p> : <><StartupAction id={data.id} kind="save" active={!!saved?.data}/><StartupAction id={data.id} kind="interest" active={interest?.data?.status === "interested"}/></>}<div className="space-y-3 border-t border-outline pt-5"><h3 className="font-headline text-lg">Private pitch deck</h3>{deck?.error ? <p role="alert" className="text-sm text-error">Deck availability could not be loaded. Refresh to retry.</p> : <DeckRequest startupId={data.id} documentId={deck?.data?.[0]?.document_id ?? null} status={deck?.data?.[0]?.request_status ?? null} />}</div><p className="text-xs text-on-surface-variant">Interest is an introduction signal, not an investment commitment.</p></div>}</aside></div></main><PublicFooter/></div>;
}
