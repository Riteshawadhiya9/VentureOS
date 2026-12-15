import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { MessageThread } from "@/components/messaging/message-thread";
import { OpenConversationControl } from "@/components/messaging/open-conversation-control";

export const dynamic = "force-dynamic";
const INBOX_PAGE_SIZE = 25;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;

function parseInboxCursor(value?: string) {
  if (!value || value.length > 180) return null;
  const separator = value.lastIndexOf("|");
  if (separator < 0) return null;
  const createdAt = value.slice(0, separator);
  const conversationId = value.slice(separator + 1);
  return TIMESTAMP.test(createdAt) && Number.isFinite(Date.parse(createdAt)) && UUID.test(conversationId)
    ? { createdAt, conversationId }
    : null;
}

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ conversation?: string; inboxBefore?: string }> }) {
  const params = await searchParams;
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/sign-in?next=%2Fmessages");
  const { data: profile, error: profileError } = await client.from("profiles").select("role,name,avatar_path,onboarding_status").eq("user_id", user.id).maybeSingle();
  if (profileError) throw new Error("Unable to load your account.");
  if (!profile || profile.onboarding_status !== "complete") redirect("/auth/continue");
  if (!["founder", "investor", "mentor", "talent"].includes(profile.role)) redirect("/admin");

  const cursor = parseInboxCursor(params.inboxBefore);
  let membershipQuery = client.from("conversation_members")
    .select("conversation_id,last_read_at,created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .order("conversation_id", { ascending: false })
    .limit(INBOX_PAGE_SIZE + 1);
  if (cursor) membershipQuery = membershipQuery.or(
    `created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},conversation_id.lt.${cursor.conversationId})`
  );
  const { data: fetchedMemberships, error: membershipError } = await membershipQuery;
  const allMemberships = fetchedMemberships ?? [];
  const memberships = allMemberships.slice(0, INBOX_PAGE_SIZE);
  const hasMoreInbox = allMemberships.length > INBOX_PAGE_SIZE;
  const lastMembership = memberships.at(-1);
  const nextInboxCursor = hasMoreInbox && lastMembership
    ? `${lastMembership.created_at}|${lastMembership.conversation_id}`
    : null;
  const ids = memberships.map(membership => membership.conversation_id);
  // Direct links and accepted-connection shortcuts may point beyond this inbox page.
  // The conversation SELECT remains subject to participant-only RLS.
  const requestedId = params.conversation && UUID.test(params.conversation) ? params.conversation : null;
  const lookupIds = [...new Set([...ids, ...(requestedId ? [requestedId] : [])])];

  const [conversations, accepted] = await Promise.all([
    lookupIds.length ? client.from("conversations").select("id,connection_id").in("id", lookupIds) : Promise.resolve({ data: [], error: null }),
    client.from("connections")
      .select("id,requester_id,recipient_id,requester:profiles!connections_requester_id_fkey(name,role),recipient:profiles!connections_recipient_id_fkey(name,role)")
      .eq("status", "accepted").or(`requester_id.eq.${user.id},recipient_id.eq.${user.id}`).limit(100),
  ]);

  // Both the preview and unread count are per conversation. Unread count calls
  // the database aggregate without applying either history or inbox page caps.
  const [previews, unreadCounts] = await Promise.all([
    Promise.all(memberships.map(async membership => {
      const result = await client.from("messages").select("conversation_id,body,sender_id,created_at,id")
        .eq("conversation_id", membership.conversation_id)
        .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle();
      return { conversationId: membership.conversation_id, row: result.data, error: result.error };
    })),
    Promise.all(memberships.map(async membership => {
      const result = await client.rpc("unread_message_count", { p_conversation_id: membership.conversation_id });
      return { conversationId: membership.conversation_id, count: result.data ?? 0, error: result.error };
    })),
  ]);

  const connectionIds = [...new Set([...(conversations.data ?? []).map(row => row.connection_id), ...(accepted.data ?? []).map(row => row.id)])];
  const { data: pairs, error: pairError } = connectionIds.length
    ? await client.from("connections").select("id,requester_id,recipient_id").in("id", connectionIds)
    : { data: [], error: null };
  const peopleIds = [...new Set((pairs ?? []).flatMap(pair => [pair.requester_id, pair.recipient_id]))];
  const { data: people, error: peopleError } = peopleIds.length
    ? await client.from("profiles").select("user_id,name,role").in("user_id", peopleIds)
    : { data: [], error: null };
  const personById = new Map((people ?? []).map(person => [person.user_id, person]));
  const pairById = new Map((pairs ?? []).map(pair => [pair.id, {
    ...pair,
    requester: personById.get(pair.requester_id),
    recipient: personById.get(pair.recipient_id),
  }]));
  const allRows = (conversations.data ?? []).map(conversation => ({
    id: conversation.id,
    connection_id: conversation.connection_id,
    connections: pairById.get(conversation.connection_id)!,
  })).filter(row => row.connections);
  const rows = allRows.filter(row => ids.includes(row.id));
  const loadError = membershipError || conversations.error || accepted.error || pairError || peopleError
    || previews.find(item => item.error)?.error || unreadCounts.find(item => item.error)?.error;
  const previewByConversation = new Map(previews.filter(item => item.row).map(item => [item.conversationId, item.row!]));
  const unreadByConversation = new Map(unreadCounts.map(item => [item.conversationId, item.count]));
  const active = requestedId ? allRows.find(row => row.id === requestedId) : null;
  const activeId = active?.id ?? null;
  const historyResult = activeId
    ? await client.from("messages").select("id,conversation_id,sender_id,body,created_at,client_key")
      .eq("conversation_id", activeId).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(51)
    : { data: [], error: null };
  const initialHistory = historyResult.data ?? [];
  const history = initialHistory.slice(0, 50).reverse();
  const historyHasMore = initialHistory.length > 50;
  const nameFor = (row: typeof rows[number]) => row.connections.requester_id === user.id ? row.connections.recipient : row.connections.requester;
  const nextInboxHref = nextInboxCursor ? `/messages?inboxBefore=${encodeURIComponent(nextInboxCursor)}` : null;

  return <DashboardShell role={profile.role as "founder" | "investor" | "mentor" | "talent"} name={profile.name ?? "Member"} avatarUrl={null}>
    <section className="space-y-5">
      <header><h1 className="font-headline text-3xl">Messages</h1><p className="mt-2 text-sm text-on-surface-variant">Private conversations with accepted connections.</p></header>
      {loadError || historyResult.error
        ? <p role="alert" className="rounded-xl border border-outline bg-surface-container p-5 text-error">Conversations could not be loaded.</p>
        : <div className="grid min-h-[70vh] gap-4 lg:grid-cols-12">
          <nav aria-label="Conversations" className="space-y-2 lg:col-span-4">
            <h2 className="font-headline text-lg">Inbox</h2>
            {rows.map(row => {
              const other = nameFor(row);
              const recent = previewByConversation.get(row.id);
              const query = new URLSearchParams();
              if (params.inboxBefore) query.set("inboxBefore", params.inboxBefore);
              query.set("conversation", row.id);
              const unread = unreadByConversation.get(row.id) ?? 0;
              return <Link key={row.id} href={`/messages?${query.toString()}`} aria-current={activeId === row.id ? "page" : undefined}
                className={`block rounded-xl border border-outline p-4 ${activeId === row.id ? "bg-primary-container" : "bg-surface-container"}`}>
                <div className="flex justify-between gap-2"><strong className="truncate">{other?.name || "Connection"}</strong>
                  {unread > 0 && <span aria-label={`${unread} unread messages`} className="rounded-full bg-primary px-2 text-xs text-on-primary">{unread}</span>}</div>
                <p className="mt-1 truncate text-sm text-on-surface-variant">{recent?.body ?? "No messages yet"}</p>
                {recent && <time className="mt-2 block text-xs text-on-surface-variant" dateTime={recent.created_at}>{new Date(recent.created_at).toLocaleString()}</time>}
              </Link>;
            })}
            {!rows.length && <p className="rounded-xl border border-dashed border-outline p-4 text-sm text-on-surface-variant">No conversations on this page.</p>}
            {nextInboxHref && <Link rel="next" href={nextInboxHref} className="block rounded-lg border border-outline px-3 py-2 text-center text-sm">Next conversations</Link>}
            <h2 className="pt-3 font-headline text-lg">Accepted connections</h2>
            {(accepted.data ?? []).map(connection => <div key={connection.id} className="flex items-center justify-between gap-2 rounded-lg border border-outline bg-surface-container p-3">
              <span className="truncate text-sm">{connection.requester_id === user.id ? personById.get(connection.recipient_id)?.name : personById.get(connection.requester_id)?.name}</span>
              <OpenConversationControl connectionId={connection.id}/>
            </div>)}
            {!accepted.data?.length && <p className="text-sm text-on-surface-variant">No accepted connections are available to message.</p>}
          </nav>
          <div className="min-h-[60vh] lg:col-span-8">
            {active ? <MessageThread key={active.id} conversationId={active.id} viewerId={user.id} participantName={nameFor(active)?.name ?? "Connection"} initialMessages={history} initialHasMore={historyHasMore}/>
              : <div className="flex h-full min-h-64 items-center justify-center rounded-xl border border-outline bg-surface-container p-6 text-center text-on-surface-variant">Select a conversation to read and send messages.</div>}
          </div>
        </div>}
      <p className="text-xs text-on-surface-variant"><Link className="underline" href="/connections">Manage accepted connections</Link></p>
    </section>
  </DashboardShell>;
}
