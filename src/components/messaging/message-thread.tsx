"use client";

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { loadOlderMessages, markMessagesRead, sendMessage } from "@/app/messages/actions";

type Row = { id: string; conversation_id: string; sender_id: string; body: string; created_at: string; client_key: string | null };
export function MessageThread({ conversationId, viewerId, participantName, initialMessages, initialHasMore }: { conversationId: string; viewerId: string; participantName: string; initialMessages: Row[]; initialHasMore: boolean }) {
  const [rows, setRows] = useState(initialMessages);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const lock = useRef(false);
  const olderLock = useRef(false);
  const initialMessageIds = useRef(initialMessages.map(message => message.id));
  const initialReadDone = useRef(false);
  const list = useRef<HTMLOListElement>(null);
  const priorScrollHeight = useRef<number | null>(null);
  const retry = useRef<{ body: string; key: string } | null>(null);
  const bottom = useRef<HTMLLIElement>(null);
  useEffect(() => {
    let live = true;
    const client = createSupabaseBrowserClient();
    if (!initialReadDone.current && initialMessageIds.current.length) {
      initialReadDone.current = true;
      void markMessagesRead(conversationId, initialMessageIds.current);
    }
    let channel: ReturnType<typeof client.channel> | undefined;
    void (async () => {
      const { data: { session } } = await client.auth.getSession();
      if (!live || !session) return;
      // Realtime validates filter columns using the JWT role at subscription time.
      await client.realtime.setAuth(session.access_token);
      if (!live) return;
      channel = client.channel(`messages:${conversationId}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` }, payload => {
        const message = payload.new as Row;
        if (live && message.conversation_id === conversationId) setRows(current => current.some(row => row.id === message.id) ? current : [...current, message].sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id)));
        if (live && message.sender_id !== viewerId) void markMessagesRead(conversationId, [message.id]);
      }).subscribe(status => { if (live) setConnected(status === "SUBSCRIBED"); });
    })().catch(() => { if (live) setConnected(false); });
    return () => { live = false; if (channel) void client.removeChannel(channel); };
  }, [conversationId, viewerId]);
  useLayoutEffect(() => {
    const element = list.current;
    if (element && priorScrollHeight.current !== null) {
      element.scrollTop += element.scrollHeight - priorScrollHeight.current;
      priorScrollHeight.current = null;
    } else bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [rows.length]);
  async function loadEarlier() {
    if (olderLock.current || !rows.length) return;
    olderLock.current = true; setLoadingOlder(true); setError("");
    const first = rows[0];
    try {
      const result = await loadOlderMessages(conversationId, first.created_at, first.id);
      if (!result.ok) { setError(result.message); return; }
      setHasMore(result.hasMore);
      if (result.rows.length) {
        if (list.current) priorScrollHeight.current = list.current.scrollHeight;
        setRows(current => {
          const byId = new Map([...result.rows, ...current].map(row => [row.id, row]));
          return [...byId.values()].sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id));
        });
        void markMessagesRead(conversationId, result.rows.map(message => message.id));
      }
    } catch { setError("Earlier messages could not be loaded. Try again."); }
    finally { olderLock.current=false; setLoadingOlder(false); }
  }
  async function submit(event: FormEvent) {
    event.preventDefault(); if (lock.current) return;
    lock.current = true; setPending(true); setError("");
    try {
      const key = retry.current?.body === body ? retry.current.key : crypto.randomUUID();
      retry.current = { body, key };
      const result = await sendMessage(conversationId, body, key);
      if (!result.ok) setError(result.message);
      else { retry.current = null; setBody(""); if ("row" in result && result.row) setRows(current => current.some(r=>r.id===result.row!.id)?current:[...current,result.row as Row]); }
    } catch { setError("Message could not be sent. Try again."); }
    finally { lock.current=false; setPending(false); }
  }
  return <section aria-label={`Conversation with ${participantName}`} className="flex h-full min-h-[60vh] flex-col overflow-hidden rounded-xl border border-outline bg-surface-container"><header className="border-b border-outline bg-surface-container-low p-4"><h2 className="font-headline text-lg">{participantName}</h2><p aria-live="polite" className="text-xs text-on-surface-variant">{connected?"Live updates connected":"Connecting to live updates…"}</p></header><ol ref={list} aria-live="polite" aria-relevant="additions" className="flex-1 space-y-3 overflow-y-auto p-4">{hasMore&&<li className="text-center"><button type="button" onClick={()=>void loadEarlier()} disabled={loadingOlder} className="rounded border border-outline px-3 py-2 text-sm disabled:opacity-60">{loadingOlder?"Loading earlier messages…":"Load earlier messages"}</button></li>}{rows.length?rows.map(row=><li key={row.id} className={`max-w-[85%] rounded-xl border border-outline p-3 ${row.sender_id===viewerId?"ml-auto bg-primary-container":"bg-surface-container-low"}`}><p className="whitespace-pre-wrap break-words">{row.body}</p><time className="mt-2 block text-right text-xs text-on-surface-variant" dateTime={row.created_at}>{new Date(row.created_at).toLocaleTimeString()}</time></li>):<li className="py-8 text-center text-sm text-on-surface-variant">No messages yet. Say hello.</li>}<li ref={bottom}/></ol><form onSubmit={submit} className="space-y-2 border-t border-outline bg-surface-container-low p-3"><label htmlFor="message-body" className="sr-only">Message</label><textarea id="message-body" value={body} onChange={e=>setBody(e.target.value)} maxLength={10000} rows={2} placeholder="Write a message…" className="w-full resize-y rounded-lg border border-outline bg-surface-container px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"/><div className="flex items-center justify-between gap-3"><span className="text-xs text-on-surface-variant">{body.length}/10,000</span><button disabled={pending||!body.trim()} className="rounded bg-primary px-4 py-2 text-sm text-on-primary disabled:opacity-60">{pending?"Sending…":"Send message"}</button></div>{error&&<p role="alert" className="text-sm text-error">{error}</p>}</form></section>;
}
