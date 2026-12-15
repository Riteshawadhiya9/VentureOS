"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { getUnreadNotifications } from "@/app/notifications/actions";
import { useNotificationLive } from "./notification-live";

export function NotificationBell() {
  const [count, setCount] = useState<number | null>(null);
  const sequence = useRef(0);
  const refresh = useCallback(() => {
    const request = ++sequence.current;
    void getUnreadNotifications().then(value => { if (request === sequence.current) setCount(value); })
      .catch(() => { if (request === sequence.current) setCount(null); });
  }, []);
  useEffect(refresh, [refresh]);
  useNotificationLive(refresh);
  return <Link href="/notifications" aria-label={count === null ? "Notifications" : `Notifications, ${count} unread`}
    className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-outline bg-surface-container hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
    <Bell size={19} aria-hidden="true" />
    {count !== null && count > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 min-w-5 rounded-full bg-primary px-1 text-center text-[10px] font-semibold leading-5 text-on-primary">{count > 99 ? "99+" : count}</span>}
  </Link>;
}
