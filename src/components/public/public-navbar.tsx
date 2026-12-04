"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MobileNavigation } from "../landing/mobile-navigation";
import { AccountControls } from "../auth/account-controls";

const links = [
  ["Explore Startups", "/startups"],
  ["Investors", "/investors"],
  ["Talent", "/jobs"],
  ["Mentorship", "/mentors"],
  ["Funding", "/funding"],
] as const;

export function PublicNavbar() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-outline bg-surface/85 backdrop-blur-md">
      <div className="mx-auto flex h-18 max-w-[1440px] items-center justify-between gap-6 px-4 py-3.5 md:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
          <span className="flex h-9 w-9 items-center justify-center rounded-md border border-primary/50 bg-primary-container">
            <span className="material-symbols-outlined text-[20px] text-accent" aria-hidden="true">change_history</span>
          </span>
          <span className="font-display text-headline-sm tracking-tight text-on-surface">VentureOS</span>
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-7 lg:flex">
          {links.map(([label, href]) => (
            <Link key={href} href={href} aria-current={pathname.startsWith(href) ? "page" : undefined} className={`font-label text-label-lg transition-colors duration-state-change ${pathname.startsWith(href) ? "text-on-surface" : "text-on-surface-variant hover:text-on-surface"}`}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <AccountControls />
          <MobileNavigation />
        </div>
      </div>
    </header>
  );
}
