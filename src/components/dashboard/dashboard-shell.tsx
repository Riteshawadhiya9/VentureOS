"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, LayoutDashboard, Compass, BriefcaseBusiness, Bookmark, CalendarDays, FileText, Settings, LogOut, Triangle, Activity, Clock, ChevronDown, Sparkles } from "lucide-react";
import type { DashboardRole } from "@/lib/dashboard/types";
import { NotificationBell } from "@/components/notifications/notification-bell";

type NavItem = { label: string; section: string; icon: typeof LayoutDashboard; href?: string };
const roleLinks: Record<DashboardRole, NavItem[]> = {
  founder: [{ label: "My startups", section: "startups", icon: Compass, href:"/dashboard/startups" }, { label: "Pitch decks", section: "decks", icon: FileText, href:"/dashboard/pitch-decks" }, { label: "Job listings", section: "jobs", icon: BriefcaseBusiness, href: "/dashboard/jobs" }, { label: "Investor activity", section: "interests", icon: Activity }, { label: "Funding", section: "funding", icon: Bookmark }, { label: "Applications", section: "applications", icon: BriefcaseBusiness }, { label: "Mentorship", section: "sessions", icon: CalendarDays }],
  investor: [{ label: "Discover startups", section: "discovery", icon: Compass, href:"/startups" }, { label: "Startup interests", section: "interests", icon: Activity }, { label: "Watchlist", section: "watchlist", icon: Bookmark, href:"/saved" }, { label: "Mentorship", section: "sessions", icon: CalendarDays }],
  mentor: [{ label: "Sessions", section: "sessions", icon: CalendarDays }, { label: "Booking requests", section: "requests", icon: FileText }, { label: "Availability", section: "availability", icon: Clock }],
  talent: [{ label: "Applications", section: "applications", icon: BriefcaseBusiness }, { label: "My resumes", section: "resumes", icon: FileText, href: "/dashboard/resumes" }, { label: "Browse jobs", section: "jobs", icon: Compass, href: "/jobs" }, { label: "Saved opportunities", section: "saved", icon: Bookmark }],
};

// Shared with /settings; keep this interface stable across both owners.
export function DashboardShell({ role, name, avatarUrl, children }: { role: DashboardRole; name: string; avatarUrl: string | null; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const account = useRef<HTMLDetailsElement>(null);
  const overview = `/dashboard/${role}`;
  const links = [
    { label: "Overview", href: overview, icon: LayoutDashboard },
    ...roleLinks[role].map(item => ({ ...item, href: item.href ?? `${overview}#${item.section}` })),
    { label: "Connections", href: "/connections", icon: Activity },
    { label: "Manage mentorship", href: "/bookings", icon: CalendarDays },
    { label: "Messages", href: "/messages", icon: Activity },
    { label: "Venture Copilot", href: "/copilot", icon: Sparkles },
    { label: "Notifications", href: "/notifications", icon: Activity },
    { label: "Recent activity", href: `${overview}#activity`, icon: Activity },
    { label: "Account settings", href: "/settings", icon: Settings },
  ];

  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    const returnFocus = trigger.current;
    element?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const media = window.matchMedia("(min-width: 1024px)");
    const onResize = () => { if (media.matches) setOpen(false); };
    media.addEventListener("change", onResize);
    return () => {
      element?.close();
      document.body.style.overflow = previous;
      media.removeEventListener("change", onResize);
      returnFocus?.focus();
    };
  }, [open]);

  useEffect(() => {
    const dismiss = (event: PointerEvent) => { if (!account.current?.contains(event.target as Node) && account.current) account.current.open = false; };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);

  const navigation = (mobile: boolean) => <>
    <div className="flex h-20 shrink-0 items-center justify-between px-6">
      <Link href="/" className="flex items-center gap-2 font-headline text-xl font-semibold" onClick={() => setOpen(false)}><span className="rounded-md border border-primary/50 bg-primary-container p-2 text-accent"><Triangle size={18} aria-hidden="true" /></span>VentureOS</Link>
      {mobile && <button type="button" className="rounded p-2" onClick={() => setOpen(false)} aria-label="Close navigation"><X size={22} aria-hidden="true" /></button>}
    </div>
    <p className="px-6 py-3 text-xs capitalize tracking-wide text-on-surface-variant">{role} workspace</p>
    <nav aria-label={`${role} workspace`} className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-2">
      {links.map(({ label, href, icon: Icon }) => { const active = pathname === href || (["/dashboard/startups", "/dashboard/jobs"].includes(href) && pathname.startsWith(`${href}/`)); return <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined} className={`flex items-center gap-3 rounded px-3 py-3 text-sm ${active ? "bg-primary-container font-semibold text-on-primary-container" : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"}`}><Icon size={18} aria-hidden="true" />{label}</Link>; })}
    </nav>
    <div className="shrink-0 border-t border-outline p-4">
      <div className="mb-3 flex items-center gap-3 rounded-lg border border-outline bg-surface-container p-3"><Avatar name={name} url={avatarUrl} /><div className="min-w-0"><p className="truncate text-sm font-semibold">{name}</p><p className="text-xs capitalize text-on-surface-variant">{role}</p></div></div>
      <form action="/auth/sign-out" method="post"><button type="submit" className="flex w-full items-center gap-3 rounded px-3 py-2 text-sm text-on-surface-variant hover:bg-surface-container hover:text-on-surface"><LogOut size={18} aria-hidden="true" />Sign out</button></form>
    </div>
  </>;

  return <div className="min-h-screen bg-surface text-on-surface lg:pl-64">
    <a href="#workspace-content" className="sr-only z-50 rounded bg-primary px-4 py-3 text-on-primary focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
    <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-outline bg-surface-container-low lg:flex">{navigation(false)}</aside>
    <dialog ref={dialog} id="workspace-navigation" aria-label="Workspace navigation" onCancel={() => setOpen(false)} onClick={event => { if (event.target === event.currentTarget) setOpen(false); }} className="fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-64 max-w-[85vw] border-0 border-r border-outline bg-surface-container-low p-0 text-on-surface backdrop:bg-surface/80">
      <div className="flex h-full flex-col">{navigation(true)}</div>
    </dialog>
    <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-3 border-b border-outline bg-surface/95 px-4 py-3 backdrop-blur md:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3"><button ref={trigger} type="button" className="rounded border border-outline bg-surface-container p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open navigation" aria-expanded={open} aria-controls="workspace-navigation"><Menu size={22} aria-hidden="true" /></button><p className="font-headline text-lg capitalize">{pathname === "/settings" ? "Account settings" : pathname === "/dashboard/pitch-decks" ? "Pitch Deck & Data Room" : `${role} overview`}</p></div>
      <div className="flex shrink-0 items-center gap-3"><NotificationBell />
      <details ref={account} className="relative shrink-0" onKeyDown={event => { if (event.key === "Escape" && account.current) { account.current.open = false; account.current.querySelector("summary")?.focus(); } }} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }}>
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-outline p-1 pr-2 [&::-webkit-details-marker]:hidden" aria-label="Account menu"><Avatar name={name} url={avatarUrl} /><span className="hidden max-w-40 truncate text-sm sm:inline">{name}</span><ChevronDown size={16} aria-hidden="true" /></summary>
        <div className="absolute right-0 mt-2 w-56 rounded-lg border border-outline bg-surface-container p-2 shadow-lg"><p className="truncate px-3 py-2 text-sm text-on-surface-variant">{name}</p><Link href="/settings" onClick={() => { if (account.current) account.current.open = false; }} className="block rounded px-3 py-3 text-sm hover:bg-surface-container-highest">Account settings</Link><form action="/auth/sign-out" method="post"><button className="w-full rounded px-3 py-3 text-left text-sm hover:bg-surface-container-highest" type="submit">Sign out</button></form></div>
      </details></div>
    </header>
    <main id="workspace-content" tabIndex={-1} className="mx-auto max-w-[1440px] p-4 md:p-6 lg:p-8">{children}</main>
  </div>;
}

export function Avatar({ name, url }: { name: string; url: string | null }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const safeUrl = url && (/^https?:\/\//i.test(url) || (url.startsWith("/") && !url.startsWith("//"))) ? url : null;
  return <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-outline bg-primary-container text-sm font-semibold text-on-primary-container">
    {safeUrl && failedUrl !== safeUrl ? <Image src={safeUrl} alt="" width={36} height={36} unoptimized onError={() => setFailedUrl(safeUrl)} className="h-full w-full object-cover" /> : <span aria-hidden="true">{name.trim().charAt(0).toUpperCase() || "U"}</span>}
  </span>;
}
