"use client";
export default function PitchDeckError({ reset }: { reset: () => void }) { return <div role="alert" className="min-h-screen bg-surface p-8 text-error"><p>Pitch deck records could not be loaded.</p><button type="button" onClick={reset} className="mt-4 rounded border border-outline px-4 py-2 text-on-surface">Retry</button></div>; }
