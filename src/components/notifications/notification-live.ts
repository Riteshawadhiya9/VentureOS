"use client";

import { useEffect, useRef } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function notifyNotificationChange() {
  window.dispatchEvent(new Event("ventureos-notifications-changed"));
}

export function useNotificationLive(onChange: () => void) {
  const callback = useRef(onChange);
  useEffect(() => { callback.current = onChange; }, [onChange]);
  useEffect(() => {
    let active = true;
    let scheduled: number | undefined;
    const client = createSupabaseBrowserClient();
    let channel: ReturnType<typeof client.channel> | undefined;
    const refresh = () => {
      if (!active || scheduled !== undefined) return;
      scheduled = window.setTimeout(() => {
        scheduled = undefined;
        if (active) callback.current();
      }, 300);
    };
    void (async () => {
      const { data: { session } } = await client.auth.getSession();
      if (!active || !session) return;
      await client.realtime.setAuth(session.access_token);
      if (!active) return;
      channel = client.channel(`ventureos:notifications:${session.user.id}`, { config: { private: true } })
        .on("broadcast", { event: "changed" }, refresh)
        .subscribe(status => { if (status === "SUBSCRIBED") refresh(); });
    })().catch(() => { /* Focus and periodic refresh remain available. */ });
    window.addEventListener("focus", refresh);
    window.addEventListener("ventureos-notifications-changed", refresh);
    const timer = window.setInterval(refresh, 60000);
    return () => {
      active = false;
      if (scheduled !== undefined) window.clearTimeout(scheduled);
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("ventureos-notifications-changed", refresh);
      if (channel) void client.removeChannel(channel);
    };
  }, []);
}
