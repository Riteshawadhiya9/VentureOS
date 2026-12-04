import Link from "next/link";

export function AuthShell({ title, description, children, back = "/" }: { title: string; description: string; children: React.ReactNode; back?: string }) {
  return <div className="grid min-h-screen grid-cols-1 lg:grid-cols-12 bg-surface text-on-surface">
    <aside className="hidden lg:col-span-5 lg:flex flex-col justify-between border-r border-outline bg-[#10251c] p-10 xl:p-16">
      <Link href="/" className="inline-flex items-center gap-3 font-headline text-2xl font-bold"><span className="flex h-10 w-10 items-center justify-center rounded bg-primary text-white">V</span> VentureOS</Link>
      <div className="max-w-md"><p className="mb-5 text-sm uppercase tracking-[.25em] text-accent">Where ambition meets opportunity</p><h2 className="font-headline text-4xl leading-tight">Build what&apos;s next, together.</h2><p className="mt-5 text-on-surface-variant">Connect with founders, investors, mentors and talent in one trusted ecosystem.</p><div className="mt-10 h-1 w-24 rounded bg-primary" /></div>
      <p className="text-xs text-on-surface-variant">© VentureOS · A place for ambitious ideas</p>
    </aside>
    <main className="flex min-h-screen flex-col justify-between p-6 sm:p-10 lg:col-span-7 lg:p-16">
      <div className="flex justify-between"><Link href={back} className="text-sm text-on-surface-variant hover:text-on-surface">← Back</Link><Link href="/" className="font-headline font-bold lg:hidden">VentureOS</Link></div>
      <div className="mx-auto w-full max-w-[480px] py-12"><p className="mb-3 text-sm font-semibold uppercase tracking-[.18em] text-accent">VentureOS account</p><h1 className="font-headline text-4xl font-semibold sm:text-5xl">{title}</h1><p className="mt-4 mb-8 text-on-surface-variant">{description}</p>{children}</div>
      <p className="text-center text-xs text-on-surface-variant">Your account is protected with email verification.</p>
    </main>
  </div>;
}
