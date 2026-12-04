import Link from "next/link";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { StartupAction } from "@/components/network/action-controls";
import { networkWorkspace } from "@/lib/network/server";

export const dynamic = "force-dynamic";
export default async function SavedPage() {
  const {client,user,role,name,avatarUrl} = await networkWorkspace("/saved");
  const {data:saved,error} = await client.from("saved_items").select("entity_id,created_at").eq("user_id",user.id).eq("entity_type","startup").order("created_at",{ascending:false}).limit(100);
  const ids = (saved ?? []).map(item=>item.entity_id);
  const targets = ids.length ? await client.from("startups").select("id,slug,name,industry,stage,status").in("id",ids).eq("status","published") : {data:[],error:null};
  const byId = new Map((targets.data ?? []).map(row=>[row.id,row]));
  return <DashboardShell role={role} name={name} avatarUrl={avatarUrl}><div className="space-y-6"><header><h1 className="font-headline text-3xl">Saved startups</h1><p className="mt-2 text-sm text-on-surface-variant">Your private watchlist. Unpublished listings remain saved but cannot be opened publicly.</p></header>{role !== "investor" ? <p className="rounded-xl border border-outline bg-surface-container p-6 text-on-surface-variant">Startup watchlists are available to Investor accounts.</p> : error || targets.error ? <p role="alert" className="rounded-xl border border-outline bg-surface-container p-6 text-error">Your watchlist could not be loaded. Refresh to retry.</p> : !saved?.length ? <div className="rounded-xl border border-dashed border-outline bg-surface-container p-8"><p className="text-on-surface-variant">No startups saved yet.</p><Link href="/startups" className="mt-3 inline-block text-on-primary-container underline">Explore startups</Link></div> : <div className="grid gap-4 md:grid-cols-2">{saved.map(item=>{const startup=byId.get(item.entity_id);return <article key={item.entity_id} className="space-y-4 rounded-xl border border-outline bg-surface-container p-5"><h2 className="font-headline text-xl">{startup?.name || "Startup currently unavailable"}</h2><p className="text-sm text-on-surface-variant">{startup ? [startup.industry,startup.stage].filter(Boolean).join(" · ") : "This listing is no longer published."}</p><div className="flex flex-wrap items-center gap-4">{startup && <Link href={`/startups/${startup.slug}`} className="text-sm text-on-primary-container underline">View startup</Link>}<StartupAction id={item.entity_id} kind="save" active/></div></article>;})}</div>}</div></DashboardShell>;
}
