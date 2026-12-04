import Image from "next/image";
import Link from "next/link";
import { PublicNavbar } from "@/components/public/public-navbar";
import { PublicFooter } from "@/components/public/public-footer";

export default function MentorProfileScreen() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-surface font-body text-on-surface">
      <PublicNavbar />
      <div className="relative">{
  <div className="min-h-[1024px] flex flex-col bg-surface" data-stitch-vh="min-h-[1024px]===min-h-screen">

    
    

    <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 md:px-6 lg:px-8 py-8 lg:py-12 flex flex-col gap-8">

      
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-on-surface-variant">
        <Link href="/mentors" className="inline-flex items-center gap-1.5 font-label text-label-md hover:text-on-surface" data-design-text-token="label-md">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_back</span>
          <span>Mentorship</span>
        </Link>
        <span className="font-label text-label-md" data-design-text-token="label-md">/</span>
        <span className="font-label text-label-md text-on-surface" data-design-text-token="label-md">Vikram Sethi</span>
      </nav>

      
      <section className="bg-surface-container border border-outline rounded-xl p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          <Image src="/images/stitch-10.jpg" alt="Vikram Sethi" className="w-24 h-24 rounded-full object-cover border-2 border-accent/50 shrink-0" width={1200} height={800} sizes="(max-width: 768px) 100vw, 50vw" />
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-surface" data-design-text-token="display-lg">Vikram Sethi</h1>
              <span className="font-mono text-mono-sm text-accent tabular-nums" data-design-text-token="mono-sm">4.9 ★ (48 Reviews)</span>
            </div>
            <p className="font-title text-title-md text-on-surface-variant" data-design-text-token="title-md">Ex-VP Product, FinScale · Enterprise GTM &amp; Pricing Advisor</p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm" data-design-text-token="label-sm">Free Office Hours</span>
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums" data-design-text-token="mono-sm">45 min · 112 Sessions Completed</span>
            </div>
          </div>
        </div>
        <Link href="/mentors/vikram-sethi" className="inline-flex items-center justify-center px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover shrink-0">
          <span data-design-text-token="label-lg">Book 1:1 session</span>
        </Link>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

        
        <div className="lg:col-span-8 flex flex-col gap-8">

          <section className="bg-surface-container border border-outline rounded-xl p-6 lg:p-8 flex flex-col gap-5">
            <h2 className="font-headline text-headline-md text-on-surface" data-design-text-token="headline-md">Biography &amp; expertise</h2>
            <p className="font-body text-body-lg text-on-surface-variant text-pretty" data-design-text-token="body-lg">
              Vikram led product and enterprise go-to-market at FinScale from $2M to $110M ARR ahead of its 2024 acquisition. On VentureOS, he mentors Seed and Series A founders on B2B enterprise sales cycles, pricing packaging, and closing their first 10 Fortune 500 pilots.
            </p>
            <div className="flex flex-wrap gap-2">
              <span className="px-3 py-1 rounded-full bg-surface-container-low border border-outline font-label text-label-md text-on-surface" data-design-text-token="label-md">Enterprise GTM</span>
              <span className="px-3 py-1 rounded-full bg-surface-container-low border border-outline font-label text-label-md text-on-surface" data-design-text-token="label-md">SaaS Pricing</span>
              <span className="px-3 py-1 rounded-full bg-surface-container-low border border-outline font-label text-label-md text-on-surface" data-design-text-token="label-md">Product Strategy</span>
              <span className="px-3 py-1 rounded-full bg-surface-container-low border border-outline font-label text-label-md text-on-surface" data-design-text-token="label-md">Series A Readiness</span>
            </div>
          </section>

          <section className="bg-surface-container border border-outline rounded-xl p-6 lg:p-8 flex flex-col gap-4">
            <h2 className="font-headline text-headline-md text-on-surface" data-design-text-token="headline-md">Key achievements</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-lg bg-surface-container-low border border-outline-variant">
                <p className="font-display text-headline-md text-accent tabular-nums" data-design-text-token="headline-md">$110M</p>
                <p className="font-body text-body-sm text-on-surface-variant mt-1" data-design-text-token="body-sm">Scaled ARR at FinScale</p>
              </div>
              <div className="p-4 rounded-lg bg-surface-container-low border border-outline-variant">
                <p className="font-display text-headline-md text-on-surface tabular-nums" data-design-text-token="headline-md">112</p>
                <p className="font-body text-body-sm text-on-surface-variant mt-1" data-design-text-token="body-sm">Founders mentored on VentureOS</p>
              </div>
              <div className="p-4 rounded-lg bg-surface-container-low border border-outline-variant">
                <p className="font-display text-headline-md text-on-surface tabular-nums" data-design-text-token="headline-md">14 yrs</p>
                <p className="font-body text-body-sm text-on-surface-variant mt-1" data-design-text-token="body-sm">B2B FinTech &amp; SaaS leadership</p>
              </div>
            </div>
          </section>

          <section className="bg-surface-container border border-outline rounded-xl p-6 lg:p-8 flex flex-col gap-5">
            <h2 className="font-headline text-headline-md text-on-surface" data-design-text-token="headline-md">Founder reviews</h2>
            <div className="flex flex-col gap-4">
              <div className="p-5 rounded-lg bg-surface-container-low border border-outline-variant flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-title text-title-md text-on-surface" data-design-text-token="title-md">Ananya Rao · Kinetix BioLabs</span>
                  <span className="font-mono text-mono-sm text-accent" data-design-text-token="mono-sm">5.0 ★</span>
                </div>
                <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">
                  &#34;Vikram restructured our enterprise pilot contract in 45 minutes. We closed two hospital networks the following month.&#34;
                </p>
              </div>
              <div className="p-5 rounded-lg bg-surface-container-low border border-outline-variant flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-title text-title-md text-on-surface" data-design-text-token="title-md">Rohan Verma · AetherGrid Energy</span>
                  <span className="font-mono text-mono-sm text-accent" data-design-text-token="mono-sm">5.0 ★</span>
                </div>
                <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">
                  &#34;Zero fluff. Actionable feedback on annual vs. usage-based pricing that doubled our ACV.&#34;
                </p>
              </div>
            </div>
          </section>

        </div>

        
        <aside className="lg:col-span-4 flex flex-col gap-6">
          <div className="bg-surface-container border border-outline rounded-xl p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-lg text-on-surface" data-design-text-token="title-lg">Availability</h2>
              <span className="font-mono text-mono-sm text-on-surface-variant" data-design-text-token="mono-sm">Dec 2026</span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center font-mono text-mono-sm">
              <span className="text-on-surface-variant py-1" data-design-text-token="mono-sm">M</span>
              <span className="text-on-surface-variant py-1" data-design-text-token="mono-sm">T</span>
              <span className="text-on-surface-variant py-1" data-design-text-token="mono-sm">W</span>
              <span className="text-on-surface-variant py-1" data-design-text-token="mono-sm">T</span>
              <span className="text-on-surface-variant py-1" data-design-text-token="mono-sm">F</span>
              <span className="text-on-surface-variant py-1" data-design-text-token="mono-sm">S</span>
              <span className="text-on-surface-variant py-1" data-design-text-token="mono-sm">S</span>

              <span className="py-2 text-on-surface-variant">1</span>
              <span className="py-2 text-on-surface-variant">2</span>
              <span className="py-2 rounded bg-primary-container text-on-primary-container font-semibold">3</span>
              <span className="py-2 rounded bg-primary text-on-primary font-semibold">4</span>
              <span className="py-2 rounded bg-primary-container text-on-primary-container font-semibold">5</span>
              <span className="py-2 text-on-surface-variant">6</span>
              <span className="py-2 text-on-surface-variant">7</span>
            </div>
            <div className="flex flex-col gap-2 pt-3 border-t border-outline-variant">
              <span className="font-label text-label-sm text-on-surface-variant" data-design-text-token="label-sm">Open Slots · Thu, Dec 4</span>
              <div className="grid grid-cols-2 gap-2">
                <Link href="/mentors/vikram-sethi" className="px-3 py-2 rounded bg-surface-container-low border border-primary text-on-primary-container font-mono text-mono-sm text-center tabular-nums" data-design-text-token="mono-sm">10:30 AM</Link>
                <Link href="/mentors/vikram-sethi" className="px-3 py-2 rounded bg-surface-container-low border border-outline text-on-surface font-mono text-mono-sm text-center tabular-nums hover:border-primary" data-design-text-token="mono-sm">02:00 PM</Link>
              </div>
            </div>
            <Link href="/mentors/vikram-sethi" className="w-full px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover text-center">
              <span data-design-text-token="label-lg">Continue to booking</span>
            </Link>
          </div>
        </aside>

      </div>
    </main>

    
    

  </div>


}</div>
      <PublicFooter />
    </div>
  );
}

