"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loadNotifications, readAllNotifications, readNotification } from "@/app/notifications/actions";
import { notificationPresentation } from "@/lib/notifications/format";
import { notifyNotificationChange, useNotificationLive } from "./notification-live";

type Page = Awaited<ReturnType<typeof loadNotifications>>;
type Row = Page["rows"][number];
const button = "rounded-md border border-outline px-4 py-2 text-sm hover:border-primary disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

export function NotificationInbox({ initial }: { initial: Page | null }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(initial?.rows ?? []);
  const [next, setNext] = useState<string | null>(initial?.next ?? null);
  const [error, setError] = useState(initial ? "" : "Notifications could not be loaded.");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const lock = useRef(false);
  const revision = useRef(0);
  const loadedOlder = useRef(false);

  const refresh = useCallback(() => {
    if (lock.current) return;
    const current = ++revision.current;
    void loadNotifications().then(page => {
      if (current !== revision.current || lock.current) return;
      setRows(previous => {
        const ids = new Set(page.rows.map(row => row.id));
        return [...page.rows, ...previous.filter(row => !ids.has(row.id) && page.next && row.created_at <= page.rows.at(-1)!.created_at)];
      });
      if (!loadedOlder.current) setNext(page.next);
      setError("");
    }).catch(() => { if (current === revision.current) setError("Notifications could not be refreshed."); });
  }, []);
  useNotificationLive(refresh);

  async function run(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    revision.current++;
    setBusy(true); setError(""); setNotice("");
    try { await work(); } catch { setError("The action could not be completed. Please try again."); }
    finally { lock.current = false; setBusy(false); }
  }

  function mark(row: Row, href?: string) {
    void run(async () => {
      if (!row.read_at) {
        setRows(current => current.map(item => item.id === row.id ? { ...item, read_at: new Date().toISOString() } : item));
        try { await readNotification(row.id); } catch (error) {
          setRows(current => current.map(item => item.id === row.id ? row : item));
          throw error;
        }
        notifyNotificationChange();
      }
      if (href) router.push(href); else setNotice("Marked as read.");
    });
  }

  function markAll() {
    void run(async () => {
      await readAllNotifications();
      setRows(current => current.map(row => ({ ...row, read_at: row.read_at ?? new Date().toISOString() })));
      setNotice("All notifications marked as read.");
      notifyNotificationChange();
    });
  }

  function more() {
    if (!next) return;
    const cursor = next;
    void run(async () => {
      const page = await loadNotifications(cursor);
      loadedOlder.current = true;
      setRows(current => [...current, ...page.rows.filter(row => !current.some(existing => existing.id === row.id))]);
      setNext(page.next);
    });
  }

  return <section aria-label="Notification inbox" className="mt-6 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-on-surface-variant">Newest first</p><button type="button" className={button} disabled={busy} onClick={markAll}>Mark all as read</button></div>
    {error && <p role="alert" className="text-sm text-error">{error} <button type="button" className="underline" onClick={refresh}>Retry</button></p>}
    <p role="status" className="text-sm text-on-surface-variant">{notice}</p>
    {!rows.length && !error && <p className="rounded-lg border border-outline bg-surface-container p-6 text-sm text-on-surface-variant">You’re all caught up. No notifications yet.</p>}
    {!!rows.length && <ul className="divide-y divide-outline overflow-hidden rounded-xl border border-outline bg-surface-container">{rows.map(row => {
      const { title, href } = notificationPresentation(row.kind, row.entity_id);
      return <li key={row.id} className={`p-5 ${row.read_at ? "" : "bg-primary-container/25"}`}>
        <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="font-semibold">{title}</h2><time dateTime={row.created_at} className="text-xs text-on-surface-variant">{new Date(row.created_at).toLocaleString()}</time></div>
        <div className="mt-3 flex flex-wrap items-center gap-4 text-sm"><span className="text-on-surface-variant">{row.read_at ? "Read" : "Unread"}</span>
          <Link href={href} onClick={event => { if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) { event.preventDefault(); mark(row, href); } }} className="text-on-primary-container underline">Open update</Link>
          {!row.read_at && <button type="button" disabled={busy} onClick={() => mark(row)} className="text-on-primary-container underline">Mark as read</button>}
        </div>
      </li>;
    })}</ul>}
    {next && <button type="button" disabled={busy} onClick={more} className={button}>{busy ? "Loading…" : "Load older notifications"}</button>}
  </section>;
}
