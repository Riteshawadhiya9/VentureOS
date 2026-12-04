"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function AccountControls() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const client = createSupabaseBrowserClient();
    void client.auth.getUser().then(({ data }) => setSignedIn(Boolean(data.user)));
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => setSignedIn(Boolean(session?.user)));
    return () => subscription.unsubscribe();
  }, []);
  return signedIn ? <div className="flex items-center gap-3"><Link href="/auth/continue" className="hidden text-sm text-on-surface-variant sm:inline">My account</Link><form method="post" action="/auth/sign-out"><button type="submit" className="rounded border border-outline px-4 py-2 text-sm text-on-surface hover:border-primary">Sign out</button></form></div> : <div className="flex items-center gap-3"><Link href="/sign-in" className="hidden rounded px-4 py-2 text-sm text-on-surface-variant sm:inline-flex">Sign In</Link><Link href="/sign-up" className="rounded bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary-hover">Get Started</Link></div>;
}
