import { PublicNavbar } from "@/components/public/public-navbar";
import { PublicFooter } from "@/components/public/public-footer";

export default function MentorshipDirectoryScreen() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-surface font-body text-on-surface">
      <PublicNavbar />
      <div className="relative">{
  <div className="min-h-[1024px] flex flex-col bg-surface" data-stitch-vh="min-h-[1024px]===min-h-screen">

    
    

    <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 md:px-6 lg:px-8 py-10 lg:py-14 flex flex-col gap-10">

      
      <section className="flex flex-col gap-6">
        <div>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-surface mb-2" data-design-text-token="display-lg">Learn from people who have built before.</h1>
          <p className="font-body text-body-lg text-on-surface-variant" data-design-text-token="body-lg">Book 1:1 office hours with exited founders, VPs of Engineering, and GTM leaders.</p>
        </div>

        <div className="bg-surface-container border border-outline rounded-xl p-4 lg:p-5 flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6 relative flex items-center">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3.5 pointer-events-none">search</span>
              <input type="search" placeholder="Search mentors by name, expertise, or past company..." className="w-full pl-10 pr-3.5 py-2.5 rounded bg-surface-container-low border border-outline text-on-surface placeholder-on-surface-variant/60 font-body text-body-md focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary" />
            </div>
            <div className="md:col-span-3">
              <select aria-label="Filter by expertise" className="w-full px-3.5 py-2.5 rounded bg-surface-container-low border border-outline text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary">
                <option>All Expertise</option>
                <option>Enterprise GTM</option>
                <option>Fundraising &amp; Pitch</option>
                <option>AI Architecture</option>
                <option>BioTech Regulatory</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <select aria-label="Filter by pricing" className="w-full px-3.5 py-2.5 rounded bg-surface-container-low border border-outline text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary">
                <option>Free &amp; Paid Sessions</option>
                <option>Free Office Hours</option>
                <option>Paid Advisory</option>
              </select>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button data-component-id="chip-filter-selected" data-component-type="chip" data-component-variant="filter" aria-pressed="true" type="button" className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary-container border border-primary text-on-primary-container font-label text-label-md">
              <span data-design-text-token="label-md">Available This Week</span>
            </button>
            <button data-component-id="chip-action" data-component-type="chip" data-component-variant="action" type="button" className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container-low border border-outline text-on-surface-variant font-label text-label-md hover:border-primary hover:text-on-surface">
              <span data-design-text-token="label-md">Free Office Hours</span>
            </button>
            <button data-component-id="chip-action" data-component-type="chip" data-component-variant="action" type="button" className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container-low border border-outline text-on-surface-variant font-label text-label-md hover:border-primary hover:text-on-surface">
              <span data-design-text-token="label-md">4.8+ Rated</span>
            </button>
          </div>
        </div>
      </section>

      
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">

        
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-5 hover:border-primary/60 transition-colors duration-state-change">
          
          <div className="flex flex-col gap-3">
            <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">
              Enterprise GTM, B2B pricing architecture, and Seed-to-Series A product-market fit.
            </p>
            <div className="flex items-center justify-between text-on-surface-variant">
              <span className="font-mono text-mono-sm tabular-nums" data-design-text-token="mono-sm">45 min session</span>
              <span className="font-label text-label-sm text-on-primary-container" data-design-text-token="label-sm">Next: Thu 10:30 AM</span>
            </div>
          </div>
          
        </article>

        
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-5 hover:border-primary/60 transition-colors duration-state-change">
          
          <div className="flex flex-col gap-3">
            <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">
              Pitch narrative refinement, investor deck teardown, and cold outreach strategy.
            </p>
            <div className="flex items-center justify-between text-on-surface-variant">
              <span className="font-mono text-mono-sm tabular-nums" data-design-text-token="mono-sm">60 min session</span>
              <span className="font-label text-label-sm text-on-primary-container" data-design-text-token="label-sm">Next: Fri 2:00 PM</span>
            </div>
          </div>
          
        </article>

        
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-5 hover:border-primary/60 transition-colors duration-state-change">
          
          <div className="flex flex-col gap-3">
            <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">
              LLM inference scaling, hiring your first 10 engineers, and SOC2 readiness.
            </p>
            <div className="flex items-center justify-between text-on-surface-variant">
              <span className="font-mono text-mono-sm tabular-nums" data-design-text-token="mono-sm">30 min session</span>
              <span className="font-label text-label-sm text-on-primary-container" data-design-text-token="label-sm">Next: Mon 11:00 AM</span>
            </div>
          </div>
          
        </article>

        
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-5 hover:border-primary/60 transition-colors duration-state-change">
          
          <div className="flex flex-col gap-3">
            <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">
              FDA 510(k) strategy, clinical pilot partnerships, and non-dilutive biotech grants.
            </p>
            <div className="flex items-center justify-between text-on-surface-variant">
              <span className="font-mono text-mono-sm tabular-nums" data-design-text-token="mono-sm">45 min session</span>
              <span className="font-label text-label-sm text-on-primary-container" data-design-text-token="label-sm">Next: Tue 4:00 PM</span>
            </div>
          </div>
          
        </article>

      </section>

    </main>

    
    

  </div>


}</div>
      <PublicFooter />
    </div>
  );
}

