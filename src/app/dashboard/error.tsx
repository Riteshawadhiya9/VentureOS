"use client";

import Link from "next/link";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="mx-auto min-h-screen max-w-2xl px-4 py-20 text-on-surface"><div role="alert" className="rounded-lg border border-outline bg-surface-container p-6"><h1 className="font-headline text-2xl">Your workspace could not be loaded</h1><p className="mt-3 text-sm leading-relaxed text-on-surface-variant">We could not verify your account or retrieve your profile. Try again. If your session has expired, sign in again.</p><div className="mt-6 flex flex-wrap gap-4"><button type="button" onClick={reset} className="rounded bg-primary px-4 py-2 text-on-primary hover:bg-primary-hover">Try again</button><Link href="/sign-in" className="rounded border border-outline px-4 py-2">Sign in</Link><Link href="/" className="rounded px-4 py-2 text-on-surface-variant">Home</Link></div></div></main>;
}
