import Link from "next/link";
import Image from "next/image";
import { MobileNavigation } from "./mobile-navigation";
import { AccountControls } from "../auth/account-controls";
export function LandingPage(){return (
  <div className="min-h-[1024px] flex flex-col bg-surface relative overflow-x-hidden" data-stitch-vh="min-h-[1024px]===min-h-screen">

    
    <div className="pointer-events-none absolute inset-x-0 top-0 h-[680px] bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(29,117,84,0.22),transparent)]"></div>

    
    <header className="sticky top-0 z-40 border-b border-outline bg-surface/85 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 h-18 py-3.5 flex items-center justify-between gap-6">
        <Link href="#top" className="flex items-center gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded">
          <div className="w-9 h-9 rounded-md bg-primary-container border border-primary/50 flex items-center justify-center">
            <span className="material-symbols-outlined text-accent text-[20px]" aria-hidden="true">change_history</span>
          </div>
          <span className="font-display text-headline-sm text-on-surface tracking-tight" data-design-text-token="headline-sm">VentureOS</span>
        </Link>

        <nav aria-label="Primary" className="hidden lg:flex items-center gap-7">
          <Link href="/startups" className="font-label text-label-lg text-on-surface-variant hover:text-on-surface transition-colors duration-state-change" data-design-text-token="label-lg">Explore Startups</Link>
          <Link href="/investors" className="font-label text-label-lg text-on-surface-variant hover:text-on-surface transition-colors duration-state-change" data-design-text-token="label-lg">Investors</Link>
          <Link href="/jobs" className="font-label text-label-lg text-on-surface-variant hover:text-on-surface transition-colors duration-state-change" data-design-text-token="label-lg">Talent</Link>
          <Link href="/mentors" className="font-label text-label-lg text-on-surface-variant hover:text-on-surface transition-colors duration-state-change" data-design-text-token="label-lg">Mentorship</Link>
          <Link href="/funding" className="font-label text-label-lg text-on-surface-variant hover:text-on-surface transition-colors duration-state-change" data-design-text-token="label-lg">Funding</Link>
        </nav>

        <div className="flex items-center gap-3">
          <AccountControls />
          <MobileNavigation />
        </div>
      </div>
    </header>

    <main id="top" className="flex-1"><p className="text-center text-label-sm text-on-surface-variant py-2">Demo preview · Illustrative profiles, metrics and AI response</p>

      
      <LandingSection0 />

      
      <LandingSection1 />

      
      <LandingSection2 />

      
      <LandingSection3 />

      
      <LandingSection4 />

      
      <LandingSection5 />

      
      <LandingSection6 />

      
      <LandingSection7 />

      
      <LandingSection8 />

    </main>

    
    <footer className="border-t border-outline bg-surface-container-low py-14">
      <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8">
        <div className="col-span-2 lg:col-span-2 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-accent text-[22px]" aria-hidden="true">change_history</span>
            <span className="font-display text-headline-sm text-on-surface" data-design-text-token="headline-sm">VentureOS</span>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant max-w-xs" data-design-text-token="body-sm">
            Where ambition meets opportunity. The unified platform for startup discovery, capital, mentorship, and talent.
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          <h4 className="font-label text-label-md text-on-surface" data-design-text-token="label-md">Ecosystem</h4>
          <Link href="/startups" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface" data-design-text-token="body-sm">Explore Startups</Link>
          <Link href="/investors" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface" data-design-text-token="body-sm">Investors</Link>
          <Link href="/jobs" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface" data-design-text-token="body-sm">Talent Marketplace</Link>
          <Link href="/mentors" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface" data-design-text-token="body-sm">Mentorship</Link>
        </div>
        <div className="flex flex-col gap-2.5">
          <h4 className="font-label text-label-md text-on-surface" data-design-text-token="label-md">Workspace</h4>
          <Link href="/dashboard/founder" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface" data-design-text-token="body-sm">Founder Dashboard</Link>
          <Link href="/copilot" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface" data-design-text-token="body-sm">Venture Copilot</Link>
          <Link href="/funding" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface" data-design-text-token="body-sm">Funding &amp; Grants</Link>
        </div>
        <div className="flex flex-col gap-2.5">
          <h4 className="font-label text-label-md text-on-surface" data-design-text-token="label-md">Company</h4>
          <Link href="#how-it-works" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface" data-design-text-token="body-sm">About</Link>
          <span aria-disabled="true" title="Policy content pending approval" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface" data-design-text-token="body-sm">Privacy &amp; Security</span>
          <span aria-disabled="true" title="Policy content pending approval" className="font-body text-body-sm text-on-surface-variant hover:text-on-surface" data-design-text-token="body-sm">Terms</span>
        </div>
      </div>
    </footer>

  </div>


);}

export function LandingSection0(){return (<section className="relative max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 pt-14 pb-20 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          
          <div className="lg:col-span-6 flex flex-col items-start gap-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-container border border-outline">
              <span className="material-symbols-outlined text-accent text-[16px]" aria-hidden="true">verified</span>
              <span className="font-label text-label-md text-on-surface-variant" data-design-text-token="label-md">Where ambition meets opportunity</span>
            </div>

            <h1 className="font-display text-display-xl-mobile lg:text-display-xl text-on-surface text-balance" data-design-text-token="display-xl">
              Great ideas deserve extraordinary opportunities.
            </h1>

            <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty" data-design-text-token="body-lg">
              The ecosystem where ambitious founders, visionary investors and exceptional talent come together to build the future.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              
              <Link href="/startups" data-component-id="button-primary" data-component-type="button" data-component-variant="primary" className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors duration-state-change ease-state-change">
                <span data-design-text-token="label-lg">Explore opportunities</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
              </Link>

              
              <Link href="/dashboard/startups/new" data-component-id="button-secondary" data-component-type="button" data-component-variant="secondary" className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded bg-surface-container border border-outline text-on-surface font-label text-label-lg hover:bg-surface-container-highest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors duration-state-change ease-state-change">
                <span data-design-text-token="label-lg">Launch your startup</span>
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-outline-variant w-full max-w-lg">
              <div>
                <p className="font-display text-headline-md text-on-surface tabular-nums" data-design-text-token="headline-md">$420M+</p>
                <p className="font-body text-body-sm text-on-surface-variant" data-design-text-token="body-sm">Capital Discovered</p>
              </div>
              <div>
                <p className="font-display text-headline-md text-on-surface tabular-nums" data-design-text-token="headline-md">1,480</p>
                <p className="font-body text-body-sm text-on-surface-variant" data-design-text-token="body-sm">Verified Startups</p>
              </div>
              <div>
                <p className="font-display text-headline-md text-accent tabular-nums" data-design-text-token="headline-md">340+</p>
                <p className="font-body text-body-sm text-on-surface-variant" data-design-text-token="body-sm">Active Funds</p>
              </div>
            </div>
          </div>

          
          <div className="lg:col-span-6 relative">
            <div className="relative rounded-xl overflow-hidden border border-outline bg-surface-container">
              <Image src="/images/stitch-02.jpg" alt="Founders collaborating in a modern studio" className="w-full h-[420px] lg:h-[480px] object-cover opacity-85" width={1600} height={1067} sizes="(max-width: 1024px) 100vw, 50vw" />
              <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/30 to-transparent"></div>

              
              <div className="absolute top-4 right-4 bg-surface-container/90 backdrop-blur-md border border-outline rounded-lg p-4 w-64 hidden sm:flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-sm text-accent uppercase tracking-wider" data-design-text-token="label-sm">Live Deal Flow</span>
                  <span className="material-symbols-outlined text-primary text-[18px]" aria-hidden="true">trending_up</span>
                </div>
                <p className="font-title text-title-md text-on-surface" data-design-text-token="title-md">AetherGrid Energy</p>
                <div className="flex items-center justify-between text-on-surface-variant">
                  <span className="font-body text-body-sm" data-design-text-token="body-sm">Series A · CleanTech</span>
                  <span className="font-mono text-mono-sm text-on-primary-container tabular-nums" data-design-text-token="mono-sm">$6.5M</span>
                </div>
              </div>

              
              <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:w-80 bg-surface-container/90 backdrop-blur-md border border-outline rounded-lg p-4 flex items-center gap-3.5">
                <Image src="/images/stitch-01.jpg" alt="Ananya Rao" className="w-12 h-12 rounded-full object-cover border border-accent/40 shrink-0" width={96} height={96} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="font-title text-title-md text-on-surface truncate" data-design-text-token="title-md">Ananya Rao</p>
                    <span className="material-symbols-outlined text-accent text-[16px]" aria-hidden="true">verified</span>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant truncate" data-design-text-token="body-sm">Founder, Kinetix BioLabs · 12 Investor Intros</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>);}

export function LandingSection1(){return (<section className="border-y border-outline-variant bg-surface-container-low py-10">
        <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <p className="font-label text-label-md text-on-surface-variant uppercase tracking-wider shrink-0" data-design-text-token="label-md">Backed &amp; trusted by leading ecosystem partners</p>
          <div className="flex flex-wrap items-center justify-center lg:justify-end gap-x-8 gap-y-4 w-full md:w-auto text-on-surface-variant/80">
            <span className="font-display text-title-lg shrink-0" data-design-text-token="title-lg">Peak XV Surge</span>
            <span className="font-display text-title-lg shrink-0" data-design-text-token="title-lg">Accel Atoms</span>
            <span className="font-display text-title-lg shrink-0" data-design-text-token="title-lg">Y Combinator</span>
            <span className="font-display text-title-lg shrink-0" data-design-text-token="title-lg">Lightspeed</span>
            <span className="font-display text-title-lg shrink-0" data-design-text-token="title-lg">IIT Madras Research</span>
          </div>
        </div>
      </section>);}

export function LandingSection2(){return (<section className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 py-20">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
          <div className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-4">
            <span className="material-symbols-outlined text-primary text-[24px]" aria-hidden="true">rocket_launch</span>
            <div>
              <p className="font-display text-display-lg-mobile lg:text-display-lg text-on-surface tabular-nums" data-design-text-token="display-lg">1,482</p>
              <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">Verified startups actively raising or hiring across 14 sectors</p>
            </div>
          </div>
          <div className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-4">
            <span className="material-symbols-outlined text-accent text-[24px]" aria-hidden="true">account_balance</span>
            <div>
              <p className="font-display text-display-lg-mobile lg:text-display-lg text-on-surface tabular-nums" data-design-text-token="display-lg">348</p>
              <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">Institutional VCs, angel syndicates &amp; micro-funds</p>
            </div>
          </div>
          <div className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-4">
            <span className="material-symbols-outlined text-primary text-[24px]" aria-hidden="true">groups</span>
            <div>
              <p className="font-display text-display-lg-mobile lg:text-display-lg text-on-surface tabular-nums" data-design-text-token="display-lg">18.4K</p>
              <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">Vetted engineers, product builders &amp; operator candidates</p>
            </div>
          </div>
          <div className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-4">
            <span className="material-symbols-outlined text-accent text-[24px]" aria-hidden="true">school</span>
            <div>
              <p className="font-display text-display-lg-mobile lg:text-display-lg text-on-surface tabular-nums" data-design-text-token="display-lg">4,900+</p>
              <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">1:1 mentorship hours completed by exited founders</p>
            </div>
          </div>
        </div>
      </section>);}

export function LandingSection3(){return (<section id="featured-startups" className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 pb-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-headline text-headline-lg text-on-surface mb-2" data-design-text-token="headline-lg">Featured startups</h2>
            <p className="font-body text-body-lg text-on-surface-variant" data-design-text-token="body-lg">High-conviction teams verified for traction, product maturity, and team pedigree.</p>
          </div>
          <Link href="/startups" className="inline-flex items-center gap-1.5 font-label text-label-lg text-accent hover:underline shrink-0" data-design-text-token="label-lg">
            <span>View all startups</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
          
          <article data-component-id="card-action" data-component-type="card" data-component-variant="action" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-5 hover:border-primary/60 transition-colors duration-state-change">
            <header className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-md bg-primary-container border border-primary/40 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-on-primary-container text-[22px]" aria-hidden="true">bolt</span>
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-title text-title-lg text-on-surface" data-design-text-token="title-lg">AetherGrid Energy</h3>
                    <span className="material-symbols-outlined text-accent text-[16px]" aria-hidden="true">verified</span>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant" data-design-text-token="body-sm">CleanTech · Series A · $6.5M Goal</p>
                </div>
              </div>
              <Link href="/sign-in" aria-label="Bookmark AetherGrid Energy" className="text-on-surface-variant hover:text-accent">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">bookmark</span>
              </Link>
            </header>
            <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">
              Autonomous microgrid orchestration software cutting commercial industrial energy waste by 34%.
            </p>
            <footer className="flex items-center justify-between pt-4 border-t border-outline-variant gap-3">
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums" data-design-text-token="mono-sm">28 Team · Bengaluru</span>
              <Link href="/startups" className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover transition-colors duration-state-change">
                <span data-design-text-token="label-md">View startup</span>
              </Link>
            </footer>
          </article>

          <article data-component-id="card-action" data-component-type="card" data-component-variant="action" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-5 hover:border-primary/60 transition-colors duration-state-change">
            <header className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-md bg-accent-container border border-accent/40 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-accent text-[22px]" aria-hidden="true">biotech</span>
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-title text-title-lg text-on-surface" data-design-text-token="title-lg">Kinetix BioLabs</h3>
                    <span className="material-symbols-outlined text-accent text-[16px]" aria-hidden="true">verified</span>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant" data-design-text-token="body-sm">HealthTech · Seed · $2.4M Goal</p>
                </div>
              </div>
              <Link href="/sign-in" aria-label="Bookmark Kinetix BioLabs" className="text-on-surface-variant hover:text-accent">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">bookmark</span>
              </Link>
            </header>
            <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">
              AI-accelerated protein folding assays for rapid metabolic screening in point-of-care clinics.
            </p>
            <footer className="flex items-center justify-between pt-4 border-t border-outline-variant gap-3">
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums" data-design-text-token="mono-sm">18 Team · San Francisco</span>
              <Link href="/startups" className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover transition-colors duration-state-change">
                <span data-design-text-token="label-md">View startup</span>
              </Link>
            </footer>
          </article>

          <article data-component-id="card-action" data-component-type="card" data-component-variant="action" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-5 hover:border-primary/60 transition-colors duration-state-change">
            <header className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-md bg-primary-container border border-primary/40 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-on-primary-container text-[22px]" aria-hidden="true">payments</span>
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-title text-title-lg text-on-surface" data-design-text-token="title-lg">Veloce Treasury</h3>
                    <span className="material-symbols-outlined text-accent text-[16px]" aria-hidden="true">verified</span>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant" data-design-text-token="body-sm">FinTech · Pre-Seed · $1.2M Goal</p>
                </div>
              </div>
              <Link href="/sign-in" aria-label="Bookmark Veloce Treasury" className="text-on-surface-variant hover:text-accent">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">bookmark</span>
              </Link>
            </header>
            <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">
              Cross-border B2B treasury automation and FX hedging built for SaaS exporters.
            </p>
            <footer className="flex items-center justify-between pt-4 border-t border-outline-variant gap-3">
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums" data-design-text-token="mono-sm">11 Team · Singapore</span>
              <Link href="/startups" className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover transition-colors duration-state-change">
                <span data-design-text-token="label-md">View startup</span>
              </Link>
            </footer>
          </article>
        </div>
      </section>);}

export function LandingSection4(){return (<section id="how-it-works" className="bg-surface-container-low border-y border-outline-variant py-20">
        <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <h2 className="font-headline text-headline-lg text-on-surface mb-3" data-design-text-token="headline-lg">Built for every pillar of the venture ecosystem</h2>
            <p className="font-body text-body-lg text-on-surface-variant" data-design-text-token="body-lg">Dedicated workspaces, discovery feeds, and verified workflows tailored to your role.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
            <Link href="/dashboard/founder" data-component-id="card-interactive" data-component-type="card" data-component-variant="interactive" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-4 hover:bg-surface-container-highest hover:border-primary transition-colors duration-state-change">
              <div className="flex items-center justify-between">
                <span className="material-symbols-outlined text-accent text-[24px]" aria-hidden="true">rocket_launch</span>
                <span className="material-symbols-outlined text-on-surface-variant text-[18px]" aria-hidden="true">arrow_forward</span>
              </div>
              <div>
                <h3 className="font-title text-title-lg text-on-surface mb-1.5" data-design-text-token="title-lg">Founders</h3>
                <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">Showcase your startup, manage pitch deck access, recruit founding talent, and apply to grants.</p>
              </div>
            </Link>

            <Link href="/investors" data-component-id="card-interactive" data-component-type="card" data-component-variant="interactive" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-4 hover:bg-surface-container-highest hover:border-primary transition-colors duration-state-change">
              <div className="flex items-center justify-between">
                <span className="material-symbols-outlined text-primary text-[24px]" aria-hidden="true">account_balance_wallet</span>
                <span className="material-symbols-outlined text-on-surface-variant text-[18px]" aria-hidden="true">arrow_forward</span>
              </div>
              <div>
                <h3 className="font-title text-title-lg text-on-surface mb-1.5" data-design-text-token="title-lg">Investors</h3>
                <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">Source vetted deal flow by thesis, track watchlists, and request confidential data rooms.</p>
              </div>
            </Link>

            <Link href="/mentors" data-component-id="card-interactive" data-component-type="card" data-component-variant="interactive" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-4 hover:bg-surface-container-highest hover:border-primary transition-colors duration-state-change">
              <div className="flex items-center justify-between">
                <span className="material-symbols-outlined text-accent text-[24px]" aria-hidden="true">psychology</span>
                <span className="material-symbols-outlined text-on-surface-variant text-[18px]" aria-hidden="true">arrow_forward</span>
              </div>
              <div>
                <h3 className="font-title text-title-lg text-on-surface mb-1.5" data-design-text-token="title-lg">Mentors</h3>
                <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">Host structured office hours, advise early-stage teams, and manage session availability.</p>
              </div>
            </Link>

            <Link href="/jobs" data-component-id="card-interactive" data-component-type="card" data-component-variant="interactive" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-4 hover:bg-surface-container-highest hover:border-primary transition-colors duration-state-change">
              <div className="flex items-center justify-between">
                <span className="material-symbols-outlined text-primary text-[24px]" aria-hidden="true">work</span>
                <span className="material-symbols-outlined text-on-surface-variant text-[18px]" aria-hidden="true">arrow_forward</span>
              </div>
              <div>
                <h3 className="font-title text-title-lg text-on-surface mb-1.5" data-design-text-token="title-lg">Talent &amp; Students</h3>
                <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">Discover high-impact engineering, design, and co-founder roles at funded startups.</p>
              </div>
            </Link>
          </div>
        </div>
      </section>);}

export function LandingSection5(){return (<section id="featured-investors" className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          <div className="lg:col-span-6 flex flex-col gap-6">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface mb-1" data-design-text-token="headline-md">Featured investors</h2>
              <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">Active partners deploying Seed through Series B capital.</p>
            </div>
            <div className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Image src="/images/stitch-04.jpg" alt="Meera Krishnan" className="w-14 h-14 rounded-full object-cover border border-accent/40 shrink-0" width={112} height={112} />
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-title text-title-md text-on-surface" data-design-text-token="title-md">Meera Krishnan</h3>
                    <span className="material-symbols-outlined text-accent text-[16px]" aria-hidden="true">verified</span>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant" data-design-text-token="body-sm">Managing Partner · Emerald Peak Ventures</p>
                  <p className="font-mono text-mono-sm text-on-primary-container mt-1 tabular-nums" data-design-text-token="mono-sm">CleanTech, AI Infra · $500K–$3M</p>
                </div>
              </div>
              <Link href="/sign-in" className="px-4 py-2 rounded bg-surface-container-highest border border-outline text-on-surface font-label text-label-md hover:border-primary transition-colors duration-state-change shrink-0">
                <span data-design-text-token="label-md">Connect</span>
              </Link>
            </div>
          </div>

          
          <div id="expert-mentors" className="lg:col-span-6 flex flex-col gap-6">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface mb-1" data-design-text-token="headline-md">Expert mentors</h2>
              <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">Operators who have scaled products from zero to IPO.</p>
            </div>
            <div className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Image src="/images/stitch-05.jpg" alt="Vikram Sethi" className="w-14 h-14 rounded-full object-cover border border-primary/40 shrink-0" width={112} height={112} />
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-title text-title-md text-on-surface" data-design-text-token="title-md">Vikram Sethi</h3>
                    <span className="font-mono text-mono-sm text-accent tabular-nums" data-design-text-token="mono-sm">4.9 ★</span>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant" data-design-text-token="body-sm">Ex-VP Product, FinScale · GTM &amp; Enterprise Sales</p>
                  <p className="font-mono text-mono-sm text-on-surface-variant mt-1 tabular-nums" data-design-text-token="mono-sm">45 min · Free Office Hours</p>
                </div>
              </div>
              <Link href="/mentors" className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover transition-colors duration-state-change shrink-0">
                <span data-design-text-token="label-md">Book session</span>
              </Link>
            </div>
          </div>
        </div>
      </section>);}

export function LandingSection6(){return (<section className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 pb-20">
        <div className="bg-surface-container-high/60 border border-outline rounded-xl p-8 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-container text-on-accent-container w-fit">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">auto_awesome</span>
              <span className="font-label text-label-sm" data-design-text-token="label-sm">Venture Copilot AI</span>
            </div>
            <h2 className="font-headline text-headline-lg text-on-surface" data-design-text-token="headline-lg">Your startup knowledge partner.</h2>
            <p className="font-body text-body-lg text-on-surface-variant" data-design-text-token="body-lg">
              Query verified regulatory guides, government grant eligibility, and your own private pitch documents with grounded citations.
            </p>
            <div className="pt-2">
              <Link href="/copilot" className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover transition-colors duration-state-change">
                <span data-design-text-token="label-lg">Open Venture Copilot</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 bg-surface border border-outline rounded-lg p-5 flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <Image src="/images/stitch-03.jpg" alt="Founder query" className="w-8 h-8 rounded-full object-cover shrink-0" width={64} height={64} />
              <div className="bg-surface-container rounded-md px-4 py-2.5 border border-outline-variant">
                <p className="font-body text-body-md text-on-surface" data-design-text-token="body-md">Which DPIIT-recognized CleanTech grants am I eligible for at Pre-Seed?</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-primary-container border border-primary/50 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-on-primary-container text-[16px]" aria-hidden="true">auto_awesome</span>
              </div>
              <div className="bg-surface-container-low rounded-md p-4 border border-outline flex flex-col gap-3 flex-1">
                <p className="font-body text-body-md text-on-surface" data-design-text-token="body-md">
                  Based on your incorporation profile, you qualify for <strong>Startup India Seed Fund Scheme (SISFS)</strong> up to ₹50L and <strong>BIRAC BIG</strong> up to ₹50L for hardware prototyping.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface-container border border-outline font-mono text-mono-sm text-accent" data-design-text-token="mono-sm">[1] DPIIT_SISFS_Guidelines_2026.pdf</span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface-container border border-outline font-mono text-mono-sm text-on-primary-container" data-design-text-token="mono-sm">[2] Private: PitchDeck_v4.pdf</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>);}

export function LandingSection7(){return (<section id="trending-jobs" className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 pb-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-headline text-headline-lg text-on-surface mb-1" data-design-text-token="headline-lg">Trending startup roles</h2>
            <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">High-ownership engineering, design, and founding roles.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          <div className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-4">
            <div>
              <span className="font-label text-label-sm text-accent" data-design-text-token="label-sm">AetherGrid Energy · Hybrid</span>
              <h3 className="font-title text-title-lg text-on-surface mt-1" data-design-text-token="title-lg">Staff Distributed Systems Engineer</h3>
            </div>
            <div className="flex items-center justify-between pt-4 border-t border-outline-variant">
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums" data-design-text-token="mono-sm">$160K–$210K + 0.4%</span>
              <Link href="/jobs" className="font-label text-label-md text-on-primary-container hover:underline" data-design-text-token="label-md">Apply now</Link>
            </div>
          </div>
          <div className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-4">
            <div>
              <span className="font-label text-label-sm text-accent" data-design-text-token="label-sm">Kinetix BioLabs · On-site</span>
              <h3 className="font-title text-title-lg text-on-surface mt-1" data-design-text-token="title-lg">Founding ML Research Scientist</h3>
            </div>
            <div className="flex items-center justify-between pt-4 border-t border-outline-variant">
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums" data-design-text-token="mono-sm">$185K–$230K + 0.8%</span>
              <Link href="/jobs" className="font-label text-label-md text-on-primary-container hover:underline" data-design-text-token="label-md">Apply now</Link>
            </div>
          </div>
          <div className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-4">
            <div>
              <span className="font-label text-label-sm text-accent" data-design-text-token="label-sm">Veloce Treasury · Remote</span>
              <h3 className="font-title text-title-lg text-on-surface mt-1" data-design-text-token="title-lg">Lead Product Designer</h3>
            </div>
            <div className="flex items-center justify-between pt-4 border-t border-outline-variant">
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums" data-design-text-token="mono-sm">$135K–$170K + 0.3%</span>
              <Link href="/jobs" className="font-label text-label-md text-on-primary-container hover:underline" data-design-text-token="label-md">Apply now</Link>
            </div>
          </div>
        </div>
      </section>);}

export function LandingSection8(){return (<section className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 pb-20">
        <div className="bg-surface-container border border-outline rounded-xl p-10 lg:p-14 text-center flex flex-col items-center gap-6 bg-[radial-gradient(ellipse_60%_80%_at_50%_100%,rgba(29,117,84,0.25),transparent)]">
          <h2 className="font-display text-display-lg-mobile lg:text-display-lg text-on-surface max-w-2xl text-balance" data-design-text-token="display-lg">Ready to build with the right backers and team?</h2>
          <p className="font-body text-body-lg text-on-surface-variant max-w-xl" data-design-text-token="body-lg">Join 20,000+ founders, investors, mentors, and builders shaping the next decade of technology.</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/sign-up" className="px-6 py-3 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover transition-colors duration-state-change">
              <span data-design-text-token="label-lg">Create your free account</span>
            </Link>
            <Link href="/startups" className="px-6 py-3 rounded bg-surface-container-highest border border-outline text-on-surface font-label text-label-lg hover:border-primary transition-colors duration-state-change">
              <span data-design-text-token="label-lg">Explore startups</span>
            </Link>
          </div>
        </div>
      </section>);}





