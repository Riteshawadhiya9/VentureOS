"use client";
import Link from "next/link";
import { ProfileAvatar } from "@/components/profile/profile-avatar";
import { useAccountPhoto } from "@/components/profile/use-account-photo";

export function AccountControls() {
  const account = useAccountPhoto();
  return account ? <div className="flex items-center gap-3"><Link href="/auth/continue" aria-label="My account" className="flex items-center gap-2 text-sm text-on-surface-variant"><ProfileAvatar name={account.name} url={account.url}/><span className="hidden sm:inline">My account</span></Link><form method="post" action="/auth/sign-out"><button type="submit" className="rounded border border-outline px-4 py-2 text-sm text-on-surface hover:border-primary">Sign out</button></form></div> : <div className="flex items-center gap-3"><Link href="/sign-in" className="hidden rounded px-4 py-2 text-sm text-on-surface-variant sm:inline-flex">Sign In</Link><Link href="/sign-up" className="rounded bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary-hover">Get Started</Link></div>;
}
