"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createCopilotConversation, listMoreCopilotConversations, loadOlderCopilotMessages, sendCopilotMessage } from "@/app/copilot/actions";

export type Conversation = { id: string; title: string; updated_at: string };
export type ChatMessage = { id: string; role: string; content: string; citations: unknown; created_at: string };
type Citation = { chunkId: string; sourceId: string; title: string; pageNumber: number | null; version: number; href: string | null };

function citations(value: unknown): Citation[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Citation => {
    if (!item || typeof item !== "object") return false;
    const citation = item as Citation;
    const href = citation.href;
    return typeof citation.chunkId === "string" && typeof citation.sourceId === "string" && typeof citation.title === "string" &&
      (citation.pageNumber === null || typeof citation.pageNumber === "number") &&
      (href === null || (typeof href === "string" && ((href.startsWith("/") && !href.startsWith("//")) || /^https:\/\//i.test(href))));
  });
}

function shortDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

export default function CopilotChat({ initialConversations, selectedConversation, initialMessages, conversationHasMore, historyHasMore, totalConversations }: {
  initialConversations: Conversation[]; selectedConversation: Conversation | null; initialMessages: ChatMessage[];
  conversationHasMore: boolean; historyHasMore: boolean; totalConversations: number;
}) {
  const router = useRouter();
  const [conversations, setConversations] = useState(initialConversations);
  const [active, setActive] = useState(selectedConversation);
  const [messages, setMessages] = useState(initialMessages);
  const [hasMoreMessages, setHasMoreMessages] = useState(historyHasMore);
  const [hasMoreConversations, setHasMoreConversations] = useState(conversationHasMore);
  const [draft, setDraft] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function createConversation() {
    if (busy) return;
    setBusy(true); setNotice("");
    try {
      const result = await createCopilotConversation();
      if (!result.ok) { setNotice(result.message); return; }
      setConversations(current => [result.conversation, ...current]);
      setActive(result.conversation); setMessages([]); setHasMoreMessages(false);
      router.replace(`/copilot?conversation=${result.conversation.id}`);
    } catch { setNotice("A new conversation could not be created."); }
    finally { setBusy(false); }
  }

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = draft.trim();
    if (!active || busy || !question) return;
    if (!consent) { setNotice("Review and accept the external AI processing notice before sending."); return; }
    setBusy(true); setNotice(""); setDraft("");
    const now = new Date().toISOString();
    const localId = crypto.randomUUID();
    setMessages(current => [...current, { id: localId, role: "user", content: question, citations: [], created_at: now }]);
    try {
      const result = await sendCopilotMessage(active.id, question, crypto.randomUUID(), consent);
      if (!result.ok) { setNotice(result.message); return; }
      setMessages(current => [...current, result.answer as ChatMessage]);
      const updated = { ...active, title: active.title === "New conversation" ? question.slice(0, 90) : active.title, updated_at: now };
      setActive(updated); setConversations(current => [updated, ...current.filter(item => item.id !== updated.id)].slice(0, 20));
      router.refresh();
    } catch { setNotice("The assistant is temporarily unavailable. Try again shortly."); }
    finally { setBusy(false); }
  }

  async function loadOlder() {
    if (!active || busy || !messages.length) return;
    setBusy(true);
    try {
      const first = messages[0];
      const result = await loadOlderCopilotMessages(active.id, first.created_at, first.id);
      if (!result.ok) { setNotice(result.message); return; }
      setMessages(current => [...result.rows as ChatMessage[], ...current]); setHasMoreMessages(result.hasMore);
    } catch { setNotice("Earlier messages could not be loaded."); }
    finally { setBusy(false); }
  }

  async function loadMoreConversations() {
    if (busy || !conversations.length) return;
    setBusy(true);
    try {
      const last = conversations.at(-1)!;
      const result = await listMoreCopilotConversations(last.updated_at, last.id);
      if (!result.ok) { setNotice(result.message); return; }
      setConversations(current => [...current, ...result.rows as Conversation[]].filter((item, index, all) => all.findIndex(row => row.id === item.id) === index));
      setHasMoreConversations(result.hasMore);
    } catch { setNotice("More conversations could not be loaded."); }
    finally { setBusy(false); }
  }

  return <div className="grid min-h-[72vh] overflow-hidden rounded-xl border border-outline bg-surface-container lg:grid-cols-[280px_minmax(0,1fr)]">
    <aside className="border-b border-outline bg-surface-container-low p-4 lg:border-b-0 lg:border-r">
      <button type="button" disabled={busy} onClick={createConversation} className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50">＋ New conversation</button>
      <div className="mt-5 flex items-center justify-between"><h2 className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">History</h2><span className="font-mono text-xs text-on-surface-variant">{totalConversations}</span></div>
      <nav aria-label="Saved conversations" className="mt-2 flex max-h-52 gap-2 overflow-x-auto lg:max-h-[58vh] lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden">
        {conversations.map(item => <Link key={item.id} href={`/copilot?conversation=${item.id}`} onClick={() => { setActive(item); setMessages([]); router.refresh(); }} aria-current={active?.id === item.id ? "page" : undefined}
          className={`min-w-48 rounded-lg border p-3 text-left lg:min-w-0 ${active?.id === item.id ? "border-primary bg-primary/10" : "border-outline bg-surface-container hover:border-primary/60"}`}>
          <span className="block truncate text-sm text-on-surface">{item.title}</span><span className="mt-1 block text-xs text-on-surface-variant">{shortDate(item.updated_at)}</span></Link>)}
        {!conversations.length && <p className="py-4 text-sm text-on-surface-variant">No saved conversations yet.</p>}
      </nav>
      {hasMoreConversations && <button type="button" disabled={busy} onClick={loadMoreConversations} className="mt-3 w-full rounded-md border border-outline px-3 py-2 text-xs text-on-primary-container hover:border-primary disabled:opacity-50">Load older conversations</button>}
          <p className="mt-5 text-xs leading-5 text-on-surface-variant">Private evidence is not sent to AI providers unless its owner has approved external processing and the feature is enabled.</p><Link href="/copilot/sources" className="mt-2 inline-block text-xs text-on-primary-container underline">Manage my private sources</Link>
    </aside>

    <section className="flex min-h-[68vh] min-w-0 flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6" aria-live="polite" aria-relevant="additions text">
        {hasMoreMessages && <div className="text-center"><button type="button" disabled={busy} onClick={loadOlder} className="rounded-md border border-outline px-4 py-2 text-xs text-on-primary-container hover:border-primary disabled:opacity-50">Load older messages</button></div>}
        {!messages.length && <div className="mx-auto flex min-h-64 max-w-xl flex-col items-center justify-center text-center"><div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-primary/50 bg-primary/10 text-xl text-on-primary-container">✦</div><h2 className="font-headline text-xl">Ask with evidence</h2><p className="mt-2 text-sm leading-6 text-on-surface-variant">Venture Copilot searches approved sources, cites the supporting pages, and tells you when evidence is missing.</p></div>}
        {messages.map(message => <article key={message.id} className={`max-w-[92%] rounded-xl border p-4 sm:max-w-[82%] ${message.role === "user" ? "ml-auto border-primary/40 bg-deep-forest/50" : "border-outline bg-surface-container-low"}`}>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-accent">{message.role === "user" ? "You" : "Venture Copilot"}</p>
          <p className="whitespace-pre-wrap break-words text-sm leading-6">{message.content}</p>
          {citations(message.citations).length > 0 && <div className="mt-4 border-t border-outline pt-3"><p className="mb-2 text-xs font-semibold text-on-primary-container">Sources</p><ul className="space-y-1">{citations(message.citations).map(item => <li key={item.chunkId} className="text-xs text-on-surface-variant">{item.href ? <a href={item.href} target={item.href.startsWith("/") ? undefined : "_blank"} rel={item.href.startsWith("/") ? undefined : "noopener noreferrer"} className="break-words text-on-primary-container underline">{item.title}{item.pageNumber ? ` · page ${item.pageNumber}` : ""}</a> : <span>{item.title}{item.pageNumber ? ` · page ${item.pageNumber}` : ""}</span>}</li>)}</ul></div>}
        </article>)}
        {busy && <p role="status" className="text-sm text-on-surface-variant">Searching approved sources…</p>}
        {notice && <p role="alert" className="rounded-md border border-error/40 bg-error/5 p-3 text-sm text-error">{notice}</p>}
      </div>
      <form onSubmit={send} className="border-t border-outline bg-surface-container-low p-3 sm:p-5">
        <label htmlFor="copilot-message" className="sr-only">Ask Venture Copilot</label>
        <div className="flex items-end gap-2"><textarea id="copilot-message" rows={2} maxLength={4000} value={draft} onChange={event => setDraft(event.target.value)} placeholder="Ask about an approved source…" disabled={!active || busy}
          className="min-h-12 flex-1 resize-y rounded-lg border border-outline bg-surface px-3 py-3 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50" />
          <button type="submit" disabled={!active || busy || !draft.trim() || !consent} className="min-h-12 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50">Send</button></div>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-2 text-xs text-on-surface-variant">
          <label className="flex max-w-3xl items-start gap-2 leading-5"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} disabled={busy} className="mt-0.5 accent-primary" />I understand my question and approved public-source excerpts will be sent to the configured external AI provider. Provider free-tier data policies may allow product improvement use. Private excerpts are excluded unless their owner approved them.</label>
          <span className="font-mono">{draft.length}/4000</span>
        </div>
      </form>
    </section>
  </div>;
}
