import Link from "next/link";
import { AlertCircle, Inbox, ArrowUpRight } from "lucide-react";
import type { DashboardData, DashboardRole, Panel } from "@/lib/dashboard/types";
import { RefreshDashboard } from "./refresh-dashboard";

function RecordPanel({ panel, href }: { panel: Panel; href?: string }) {
  return <section id={panel.id} aria-labelledby={`${panel.id}-heading`} className="min-w-0 overflow-hidden rounded-lg border border-outline bg-surface-container">
    <div className="p-5 md:p-6"><h2 id={`${panel.id}-heading`} className="font-headline text-xl font-semibold">{panel.title}</h2><p className="mt-2 text-sm leading-relaxed text-on-surface-variant">{panel.description}</p></div>
    {panel.state !== "ready" ? <div role={panel.state === "unavailable" ? "status" : "alert"} className="mx-5 mb-5 rounded-md border border-outline bg-surface-container-low p-5"><AlertCircle size={22} className="mb-3 text-on-surface-variant" aria-hidden="true" /><p className="text-sm">{panel.state === "unavailable" ? "Not available for this role. No activity total is shown." : panel.state === "denied" ? "You do not have permission to view these records." : "These records could not be loaded. Use Refresh to try again."}</p></div>
      : !panel.rows.length ? <div className="mx-5 mb-5 rounded-md border border-dashed border-outline bg-surface-container-low p-6"><Inbox size={24} className="mb-3 text-on-surface-variant" aria-hidden="true" /><p className="text-sm leading-relaxed text-on-surface-variant">{panel.empty}</p></div>
      : <div className="overflow-x-auto" role="region" aria-label={`${panel.title} records`} tabIndex={0}><table className="w-full text-left text-sm"><caption className="sr-only">{panel.title}</caption><thead className="border-y border-outline bg-surface-container-low text-xs text-on-surface-variant"><tr>{[...panel.columns, "Status"].map(column => <th key={column} scope="col" className="px-5 py-3 font-medium">{column}</th>)}</tr></thead><tbody className="divide-y divide-outline-variant">{panel.rows.map(row => <tr key={row.id} className="hover:bg-surface-container-highest/40">{row.cells.map((cell, index) => <td key={index} className={`px-5 py-4 ${index ? "text-on-surface-variant" : "font-medium"}`}>{cell}</td>)}<td className="px-5 py-4"><span className="inline-block rounded-full border border-outline bg-surface-container-low px-2.5 py-1 text-xs capitalize text-on-surface-variant">{row.status?.replaceAll("_", " ") ?? "—"}</span></td></tr>)}</tbody></table></div>}
    {href && <div className="px-5 pb-5"><Link href={href} className="text-sm text-on-primary-container underline">Open {panel.title.toLowerCase()}</Link></div>}
  </section>;
}

function panelRoute(role: DashboardRole, id: string) {
  if (id === "activity") return "/notifications";
  if (["sessions", "requests", "availability"].includes(id)) return "/bookings";
  if (id === "funding") return "/funding";
  if (id === "applications") return role === "founder" ? "/dashboard/jobs" : "/applications";
  if (id === "startups") return "/dashboard/startups";
  if (id === "discovery" || id === "interests") return "/startups";
  if (id === "watchlist" || id === "saved") return "/saved";
  if (id === "jobs") return "/jobs";
  if (id === "resumes") return "/dashboard/resumes";
  return undefined;
}

const introductions: Record<DashboardRole, string> = {
  founder: "Your startups, hiring activity and mentorship in one place.",
  investor: "Keep track of your watchlist, startup interests and approved deck access.",
  mentor: "Your booking requests, availability and upcoming sessions.",
  talent: "Follow your applications, resume records and published opportunities.",
};

export function DashboardOverview({ role, name, data }: { role: DashboardRole; name: string; data: DashboardData }) {
  const unavailable = data.metrics.some(metric => metric.state !== "ready") || data.panels.some(panel => panel.state === "error" || panel.state === "denied");
  return <div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="font-headline text-2xl font-semibold md:text-3xl">Welcome, {name || "to your workspace"}</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-on-surface-variant">{introductions[role]}</p></div><RefreshDashboard /></div>
    {unavailable && <p role="status" className="rounded border border-outline bg-surface-container p-4 text-sm text-error">Some dashboard data is unavailable. Unavailable metrics are not counted as zero. Refresh to retry failed requests.</p>}
    {data.profileOverview && <section aria-label={data.profileOverview.title} className="rounded-lg border border-outline bg-surface-container p-5"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-headline text-xl font-semibold">{data.profileOverview.title}</h2>{data.profileOverview.completion !== undefined && <span className="font-mono text-sm tabular-nums text-accent">{data.profileOverview.completion === null ? "Completion unavailable" : `${data.profileOverview.completion}% complete`}</span>}</div><p className="mt-2 text-sm text-on-surface-variant">{data.profileOverview.detail}</p><Link href="/settings" className="mt-3 inline-block text-sm text-on-primary-container underline">Edit profile</Link></section>}
    <section aria-label="Workspace metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{data.metrics.map(metric => <div key={metric.label} className="flex flex-col gap-3 rounded-lg border border-outline bg-surface-container p-5"><h2 className="text-sm text-on-surface-variant">{metric.label}</h2><p className="font-mono text-3xl font-medium tabular-nums">{metric.state === "ready" && metric.value !== null ? metric.value.toLocaleString("en-GB") : <span className="text-base text-error">{metric.state === "denied" ? "Access denied" : "Unavailable"}</span>}</p><p className="text-xs leading-relaxed text-on-surface-variant">{metric.detail}</p></div>)}</section>
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">{data.panels.map((panel, index) => <div key={panel.id} className={index < 2 ? (index === 0 ? "lg:col-span-7" : "lg:col-span-5") : "lg:col-span-12"}><RecordPanel panel={panel} href={panelRoute(role, panel.id)} /></div>)}</div>
    <nav aria-label="Workspace quick actions" className="flex flex-wrap items-center gap-4 rounded-lg border border-outline bg-surface-container-low p-5"><span className="text-sm text-on-surface-variant">Quick actions</span>{role === "founder" && <><Link href="/dashboard/startups/new" className="inline-flex items-center gap-2 rounded bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover">Create startup<ArrowUpRight size={16} aria-hidden="true" /></Link><Link href="/dashboard/startups" className="rounded border border-outline px-4 py-2 text-sm hover:bg-surface-container">Manage startups</Link><Link href="/dashboard/jobs/new" className="rounded border border-outline px-4 py-2 text-sm hover:bg-surface-container">Post a job</Link></>}{role === "talent" && <><Link href="/jobs" className="rounded bg-primary px-4 py-2 text-sm font-medium text-on-primary">Browse jobs</Link><Link href="/dashboard/resumes" className="rounded border border-outline px-4 py-2 text-sm">Manage resumes</Link></>}{role === "investor" && <><Link href="/startups" className="rounded bg-primary px-4 py-2 text-sm font-medium text-on-primary">Discover startups</Link><Link href="/saved" className="rounded border border-outline px-4 py-2 text-sm">Watchlist</Link></>}{role !== "mentor" && <Link href="/mentors" className="rounded border border-outline px-4 py-2 text-sm">Discover mentors</Link>}<Link href="/bookings" className="rounded bg-primary px-4 py-2 text-sm font-medium text-on-primary">Manage mentorship</Link><Link href="/connections" className="rounded border border-outline px-4 py-2 text-sm">Connections</Link><Link href="/settings" className="inline-flex items-center gap-2 rounded border border-outline px-4 py-2 text-sm font-medium hover:bg-surface-container">Update profile</Link><Link href={`/dashboard/${role}#activity`} className="rounded border border-outline px-4 py-2 text-sm hover:bg-surface-container">Review recent activity</Link></nav>
  </div>;
}
