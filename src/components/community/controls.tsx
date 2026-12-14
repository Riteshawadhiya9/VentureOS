"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createCommunityComment, createCommunityPost, reportCommunityContent, toggleCommunityLike, updateCommunityContent, type CommunityResult } from "@/app/community/actions";

const input = "w-full rounded-lg border border-outline bg-surface-container-low px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
const button = "rounded border border-outline px-3 py-2 text-sm hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60";
const fallback: CommunityResult = { ok: false, message: "The request failed. Try again." };

function Feedback({ result }: { result: CommunityResult | null }) {
  return result?.message ? <p role={result.ok ? "status" : "alert"} className={`text-sm ${result.ok ? "text-on-primary-container" : "text-error"}`}>{result.message}</p> : null;
}

export function PostComposer() {
  const router = useRouter();
  const lock = useRef(false);
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<CommunityResult | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true; setPending(true);
    try {
      const next = await createCommunityPost(body);
      setResult(next);
      if (next.ok) { setBody(""); router.refresh(); }
    } catch { setResult(fallback); }
    finally { lock.current = false; setPending(false); }
  }
  return <form onSubmit={event => void submit(event)} className="space-y-3 rounded-xl border border-outline bg-surface-container p-5">
    <label htmlFor="community-post" className="block font-headline text-lg">Share with the community</label>
    <textarea id="community-post" value={body} onChange={event => setBody(event.target.value)} maxLength={10000} rows={3} placeholder="Share a milestone, ask a founder question, or announce a role..." className={input}/>
    <div className="flex items-center justify-between gap-3"><span className="text-xs text-on-surface-variant">Text posts only · {body.length}/10,000</span><button disabled={pending} className="rounded bg-primary px-5 py-2 text-sm font-medium text-on-primary disabled:opacity-60">{pending ? "Publishing…" : "Publish post"}</button></div>
    <Feedback result={result}/>
  </form>;
}

export function CommentComposer({ postId }: { postId: string }) {
  const router = useRouter();
  const lock = useRef(false);
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<CommunityResult | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true; setPending(true);
    try {
      const next = await createCommunityComment(postId, body);
      setResult(next);
      if (next.ok) { setBody(""); router.refresh(); }
    } catch { setResult(fallback); }
    finally { lock.current = false; setPending(false); }
  }
  return <form onSubmit={event => void submit(event)} className="space-y-3 rounded-xl border border-outline bg-surface-container p-5">
    <label htmlFor="community-comment" className="block font-medium">Add a comment</label>
    <textarea id="community-comment" value={body} onChange={event => setBody(event.target.value)} maxLength={5000} rows={3} className={input}/>
    <button disabled={pending} className="rounded bg-primary px-4 py-2 text-sm font-medium text-on-primary disabled:opacity-60">{pending ? "Adding…" : "Add comment"}</button>
    <Feedback result={result}/>
  </form>;
}

export function ContentActions({ kind, id, body, owner }: { kind: "post" | "comment"; id: string; body: string; owner: boolean }) {
  const router = useRouter();
  const lock = useRef(false);
  const [current, setCurrent] = useState(body);
  const [draft, setDraft] = useState(body);
  const [reason, setReason] = useState("");
  const [mode, setMode] = useState<"edit" | "report" | null>(null);
  const [removed, setRemoved] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<CommunityResult | null>(null);
  async function act(operation: "edit" | "remove" | "report") {
    if (lock.current) return;
    lock.current = true; setPending(true);
    try {
      const next = operation === "report" ? await reportCommunityContent(kind, id, reason) :
        await updateCommunityContent(kind, id, operation, operation === "edit" ? draft : undefined);
      setResult(next);
      if (next.ok) {
        if (operation === "edit") setCurrent(draft.trim());
        if (operation === "remove") setRemoved(true);
        if (operation === "report") setReason("");
        setMode(null);
        router.refresh();
      }
    } catch { setResult(fallback); }
    finally { lock.current = false; setPending(false); }
  }
  return <div className="space-y-3">
    {removed ? <p className="text-sm text-on-surface-variant">This {kind} is removed.</p> : <>
      <p className="whitespace-pre-wrap break-words text-on-surface">{current}</p>
      <div className="flex flex-wrap gap-2">{owner && <><button type="button" disabled={pending} onClick={() => { setDraft(current); setMode(mode === "edit" ? null : "edit"); }} className={button}>Edit</button><button type="button" disabled={pending} onClick={() => void act("remove")} className={button}>Remove</button></>}
        <button type="button" disabled={pending} onClick={() => setMode(mode === "report" ? null : "report")} className={button}>Report</button></div>
      {mode === "edit" && owner && <form onSubmit={event => { event.preventDefault(); void act("edit"); }} className="space-y-2"><label className="block text-sm">Edit {kind}<textarea value={draft} onChange={event => setDraft(event.target.value)} maxLength={kind === "post" ? 10000 : 5000} rows={3} className={input}/></label><button disabled={pending} className={button}>{pending ? "Saving…" : "Save changes"}</button></form>}
      {mode === "report" && <form onSubmit={event => { event.preventDefault(); void act("report"); }} className="space-y-2"><label className="block text-sm">Reason for report<textarea value={reason} onChange={event => setReason(event.target.value)} minLength={3} maxLength={1200} rows={2} className={input}/></label><button disabled={pending} className={button}>{pending ? "Sending…" : "Send report"}</button></form>}
    </>}
    <Feedback result={result}/>
  </div>;
}

export function LikeControl({ postId, initialLiked, initialCount }: { postId: string; initialLiked: boolean; initialCount: number }) {
  const lock = useRef(false);
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<CommunityResult | null>(null);
  async function toggle() {
    if (lock.current) return;
    lock.current = true; setPending(true);
    try {
      const next = await toggleCommunityLike(postId, liked);
      setResult(next);
      if (next.ok && next.liked !== undefined) {
        if (next.changed) setCount(value => Math.max(0, value + (next.liked ? 1 : -1)));
        setLiked(next.liked);
      }
    } catch { setResult(fallback); }
    finally { lock.current = false; setPending(false); }
  }
  return <div className="flex items-center gap-2"><button type="button" disabled={pending} aria-pressed={liked} onClick={() => void toggle()} className={button}>{pending ? "Updating…" : liked ? "Unlike" : "Like"}</button><span className="text-sm tabular-nums text-on-surface-variant">{count} {count === 1 ? "like" : "likes"}</span><Feedback result={result}/></div>;
}
