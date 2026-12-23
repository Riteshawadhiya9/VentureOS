import Link from "next/link";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ConnectionAction } from "@/components/network/action-controls";
import { profileSummaries } from "@/lib/profile/summaries";
import { networkWorkspace } from "@/lib/network/server";

export const dynamic = "force-dynamic";
export default async function ConnectionsPage() {
  const {client,user,role,name,avatarUrl} = await networkWorkspace("/connections");
  const [{data,error},{data:members,error:membersError}] = await Promise.all([
    client.from("connections").select("id,requester_id,recipient_id,status,created_at").or(`requester_id.eq.${user.id},recipient_id.eq.${user.id}`).order("created_at",{ascending:false}).limit(100),
    client.from("profile_summaries").select("user_id,name,role").neq("user_id",user.id).order("name").limit(20),
  ]);
  const people = await profileSummaries(client, (data ?? []).flatMap(row => [row.requester_id, row.recipient_id]));
  const incoming = (data ?? []).filter(item=>item.status === "pending" && item.recipient_id === user.id);
  const outgoing = (data ?? []).filter(item=>item.status === "pending" && item.requester_id === user.id);
  const accepted = (data ?? []).filter(item=>item.status === "accepted");
  const closed = (data ?? []).filter(item=>["declined","cancelled"].includes(item.status));
  const cards = (rows:typeof data,mode:"incoming"|"outgoing"|"accepted"|"closed") => rows?.map(item=>{
    const other = people.get(item.requester_id === user.id ? item.recipient_id : item.requester_id);
    return <article key={item.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-outline bg-surface-container p-5"><div><h3 className="font-headline text-lg">{other?.name || "Member"}</h3><p className="text-sm capitalize text-on-surface-variant">{other?.role || "member"} · {item.status}</p></div><div className="flex flex-wrap gap-2">{mode === "incoming" && <><ConnectionAction id={item.id} decision="accept"/><ConnectionAction id={item.id} decision="decline"/></>}{mode === "outgoing" && <ConnectionAction id={item.id} decision="cancel"/>}{mode === "closed" && item.requester_id === user.id && <ConnectionAction id={item.recipient_id} decision="request"/>}{mode === "accepted" && <Link href="/messages" className="rounded bg-primary px-4 py-2 text-sm text-on-primary">Message</Link>}{mode === "accepted" && other?.role === "investor" && <Link href={`/investors/${item.requester_id === user.id ? item.recipient_id : item.requester_id}`} className="text-sm text-on-primary-container underline">View profile</Link>}</div></article>;
  });
  return <DashboardShell role={role} name={name} avatarUrl={avatarUrl}><div className="space-y-7"><header><h1 className="font-headline text-3xl">Connections & requests</h1><p className="mt-2 text-sm text-on-surface-variant">Manage introductions to other VentureOS members.</p></header>{error ? <p role="alert" className="rounded-xl border border-outline bg-surface-container p-6 text-error">Connections could not be loaded. Refresh to retry.</p> : <>
    <section className="space-y-3"><h2 className="font-headline text-xl">Received requests ({incoming.length})</h2>{incoming.length ? cards(incoming,"incoming") : <p className="rounded border border-dashed border-outline p-5 text-sm text-on-surface-variant">No requests awaiting your response.</p>}</section>
    <section className="space-y-3"><h2 className="font-headline text-xl">Sent requests ({outgoing.length})</h2>{outgoing.length ? cards(outgoing,"outgoing") : <p className="rounded border border-dashed border-outline p-5 text-sm text-on-surface-variant">No outgoing requests.</p>}</section>
    <section className="space-y-3"><h2 className="font-headline text-xl">Accepted connections ({accepted.length})</h2>{accepted.length ? cards(accepted,"accepted") : <p className="rounded border border-dashed border-outline p-5 text-sm text-on-surface-variant">No accepted connections yet.</p>}</section>
    {closed.length > 0 && <section className="space-y-3"><h2 className="font-headline text-xl">Past requests</h2>{cards(closed,"closed")}</section>}
    <section className="space-y-3"><h2 className="font-headline text-xl">Discover members</h2>{membersError ? <p role="alert" className="text-sm text-error">Members could not be loaded.</p> : !members?.length ? <p className="text-sm text-on-surface-variant">No other members available.</p> : <div className="grid gap-3 md:grid-cols-2">{members.map(member=>{
      if (!member.user_id) return null;
      const existing = (data ?? []).find(item=>item.requester_id === member.user_id || item.recipient_id === member.user_id);
      const mayRequest = !existing || (["declined","cancelled"].includes(existing.status) && existing.requester_id === user.id);
      return <article key={member.user_id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-outline bg-surface-container p-4"><div><h3 className="font-medium">{member.name || "Member"}</h3><p className="text-xs capitalize text-on-surface-variant">{member.role}</p></div>{mayRequest ? <ConnectionAction id={member.user_id} decision="request"/> : <span className="text-xs capitalize text-on-surface-variant">{existing?.status}</span>}</article>;
    })}</div>}</section>
    <Link href="/investors" className="inline-block text-sm text-on-primary-container underline">Discover investors</Link>
  </>}</div></DashboardShell>;
}
