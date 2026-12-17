import Link from "next/link";

export function PublicFooter() {
  return (
    <footer className="border-t border-outline bg-surface-container-low py-14">
      <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-8 px-4 md:grid-cols-4 md:px-6 lg:grid-cols-5 lg:px-8">
        <div className="col-span-2 flex flex-col gap-3 lg:col-span-2">
          <Link href="/" className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[22px] text-accent" aria-hidden="true">change_history</span>
            <span className="font-display text-headline-sm text-on-surface">VentureOS</span>
          </Link>
          <p className="max-w-xs font-body text-body-sm text-on-surface-variant">Where ambition meets opportunity. The unified platform for startup discovery, capital, mentorship, and talent.</p>
        </div>
        <div className="flex flex-col gap-2.5">
          <h2 className="font-label text-label-md text-on-surface">Ecosystem</h2>
          <Link href="/startups" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface">Explore Startups</Link>
          <Link href="/investors" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface">Investors</Link>
          <Link href="/jobs" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface">Talent Marketplace</Link>
          <Link href="/mentors" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface">Mentorship</Link>
        </div>
        <div className="flex flex-col gap-2.5">
          <h2 className="font-label text-label-md text-on-surface">Workspace</h2>
          <Link href="/dashboard/founder" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface">Founder Dashboard</Link>
          <Link href="/copilot" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface">Venture Copilot</Link>
          <Link href="/funding" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface">Funding &amp; Grants</Link>
        </div>
        <div className="flex flex-col gap-2.5">
          <h2 className="font-label text-label-md text-on-surface">Company</h2>
          <a href="#about" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface">About</a>
          <span className="font-body text-body-sm text-on-surface-variant">Privacy &amp; Security</span>
          <span className="font-body text-body-sm text-on-surface-variant">Terms</span>
        </div>
      </div>
    </footer>
  );
}
