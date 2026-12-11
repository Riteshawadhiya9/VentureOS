"use client";
export default function ErrorPage({ reset }: { reset: () => void }) { return <main className="min-h-screen bg-surface p-8 text-on-surface"><p role="alert">Mentorship could not be loaded.</p><button onClick={reset} className="mt-4 rounded bg-primary px-4 py-2 text-on-primary">Try again</button></main>; }
