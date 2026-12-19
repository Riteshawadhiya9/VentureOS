"use client";
import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { ownedAvatarPath } from "@/lib/profile/photo";

export function useAccountPhoto(enabled = true) {
  const [account, setAccount] = useState<{ id: string; name: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const client = createSupabaseBrowserClient();
    let active = true;
    let generation = 0;
    async function load(id: string | null) {
      const current = ++generation;
      if (!id) { if (active) setAccount(null); return; }
      setAccount(previous => previous?.id === id ? previous : null);
      const { data } = await client.from("profiles").select("name,avatar_path").eq("user_id", id).maybeSingle();
      if (!active || current !== generation) return;
      const path = ownedAvatarPath(id, data?.avatar_path);
      setAccount({ id, name: data?.name || "Member", url: path ? client.storage.from("avatars").getPublicUrl(path).data.publicUrl : null });
    }
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      // Defer database requests until the auth callback releases its lock.
      const id = session?.user.id ?? null;
      queueMicrotask(() => { if (active) void load(id); });
    });
    return () => { active = false; generation++; subscription.unsubscribe(); };
  }, [enabled]);
  return account;
}
