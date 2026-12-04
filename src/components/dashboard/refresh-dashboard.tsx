"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

export function RefreshDashboard() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <div className="flex items-center gap-3"><button type="button" disabled={pending} onClick={() => startTransition(() => router.refresh())} className="inline-flex items-center gap-2 rounded border border-outline bg-surface-container px-4 py-2 text-sm hover:border-primary disabled:opacity-60"><RefreshCw size={16} aria-hidden="true" />{pending ? "Refreshing…" : "Refresh"}</button><span className="sr-only" role="status">{pending ? "Refreshing dashboard data" : "Dashboard ready"}</span></div>;
}
