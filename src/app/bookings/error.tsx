"use client";

export default function BookingsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <section role="alert" className="mx-auto max-w-2xl space-y-4 rounded-xl border border-outline bg-surface-container p-8"><h1 className="font-headline text-2xl">Mentorship sessions are unavailable</h1><p className="text-on-surface-variant">We could not load your sessions. Your booking records are unchanged.</p><button onClick={reset} className="rounded bg-primary px-4 py-2 text-on-primary">Try again</button></section>;
}
