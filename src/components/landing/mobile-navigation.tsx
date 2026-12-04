"use client";
import { useState } from "react";
import Link from "next/link";
const links = [["Explore Startups", "/startups"], ["Investors", "/investors"], ["Talent", "/jobs"], ["Mentorship", "/mentors"], ["Funding", "/funding"], ["Sign In", "/sign-in"]];
export function MobileNavigation() {
 const [open, setOpen] = useState(false);
 return <div className="lg:hidden" onKeyDown={e => { if(e.key === "Escape") setOpen(false); }}>
 <button type="button" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="mobile-nav" onClick={()=>setOpen(!open)} className="inline-flex w-10 h-10 items-center justify-center rounded border border-outline bg-surface-container"><span aria-hidden="true">{open ? "×" : "☰"}</span></button>
 {open && <nav id="mobile-nav" aria-label="Mobile navigation" className="absolute inset-x-0 top-full border-b border-outline bg-surface p-4 shadow-lg">{links.map(([label,href])=><Link key={href} href={href} onClick={()=>setOpen(false)} className="block rounded px-4 py-3 text-on-surface hover:bg-surface-container">{label}</Link>)}</nav>}
 </div>;
}
