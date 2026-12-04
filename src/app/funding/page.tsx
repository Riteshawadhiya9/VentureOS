import { PublicNavbar } from "@/components/public/public-navbar";
import { PublicFooter } from "@/components/public/public-footer";

export default function FundingOpportunitiesScreen() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-surface font-body text-on-surface">
      <PublicNavbar />
      <div className="relative">{
  <div className="min-h-[1024px] flex flex-col bg-surface" data-stitch-vh="min-h-[1024px]===min-h-screen">

    
    

    <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 md:px-6 lg:px-8 py-10 lg:py-14 flex flex-col gap-10">

      
      <section className="flex flex-col gap-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-surface mb-2" data-design-text-token="display-lg">Fuel your next breakthrough.</h1>
            <p className="font-body text-body-lg text-on-surface-variant" data-design-text-token="body-lg">Discover non-dilutive government grants, accelerators, incubators, and venture capital programs.</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="px-3.5 py-1.5 rounded-full bg-surface-container border border-outline font-mono text-mono-sm text-on-primary-container tabular-nums" data-design-text-token="mono-sm">3 Saved · 2 Applied</span>
          </div>
        </div>

        <div className="bg-surface-container border border-outline rounded-xl p-4 lg:p-5 flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6 relative flex items-center">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3.5 pointer-events-none">search</span>
              <input type="search" placeholder="Search grants, accelerators, or eligibility criteria..." className="w-full pl-10 pr-3.5 py-2.5 rounded bg-surface-container-low border border-outline text-on-surface placeholder-on-surface-variant/60 font-body text-body-md focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary" />
            </div>
            <div className="md:col-span-3">
              <select aria-label="Filter by program category" className="w-full px-3.5 py-2.5 rounded bg-surface-container-low border border-outline text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary">
                <option>All Categories</option>
                <option>Government Grant</option>
                <option>Accelerator</option>
                <option>Incubator</option>
                <option>Startup Competition</option>
                <option>Venture Capital</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <select aria-label="Filter by eligibility" className="w-full px-3.5 py-2.5 rounded bg-surface-container-low border border-outline text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary">
                <option>All Eligibility</option>
                <option>DPIIT Recognized</option>
                <option>Pre-Revenue / Idea</option>
                <option>Climate / DeepTech</option>
                <option>Women-Led Ventures</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button data-component-id="chip-filter-selected" data-component-type="chip" data-component-variant="filter" aria-pressed="true" type="button" className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary-container border border-primary text-on-primary-container font-label text-label-md">
              <span data-design-text-token="label-md">Open Deadlines</span>
            </button>
            <button data-component-id="chip-action" data-component-type="chip" data-component-variant="action" type="button" className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container-low border border-outline text-on-surface-variant font-label text-label-md hover:border-primary hover:text-on-surface">
              <span data-design-text-token="label-md">Non-Dilutive Grants</span>
            </button>
            <button data-component-id="chip-action" data-component-type="chip" data-component-variant="action" type="button" className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container-low border border-outline text-on-surface-variant font-label text-label-md hover:border-primary hover:text-on-surface">
              <span data-design-text-token="label-md">Accelerators</span>
            </button>
          </div>
        </div>
      </section>

      
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">

        
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-5 hover:border-primary/60 transition-colors duration-state-change">
          
          <div className="flex flex-col gap-2.5">
            <p className="font-mono text-title-md text-accent tabular-nums" data-design-text-token="title-md">Up to ₹50,00,000 (~$60K)</p>
            <p className="font-body text-body-sm text-on-surface-variant" data-design-text-token="body-sm">Eligibility: DPIIT-recognized startups incorporated &lt;2 years ago.</p>
          </div>
          
        </article>

        
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-5 hover:border-primary/60 transition-colors duration-state-change">
          
          <div className="flex flex-col gap-2.5">
            <p className="font-mono text-title-md text-accent tabular-nums" data-design-text-token="title-md">$500,000 Standard Deal</p>
            <p className="font-body text-body-sm text-on-surface-variant" data-design-text-token="body-sm">Eligibility: Global tech founders at idea, prototype, or early-revenue stage.</p>
          </div>
          
        </article>

        
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-5 hover:border-primary/60 transition-colors duration-state-change">
          
          <div className="flex flex-col gap-2.5">
            <p className="font-mono text-title-md text-accent tabular-nums" data-design-text-token="title-md">₹25L Grant + Lab Access</p>
            <p className="font-body text-body-sm text-on-surface-variant" data-design-text-token="body-sm">Eligibility: Hardware, robotics, and clean-energy IP-driven teams.</p>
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

