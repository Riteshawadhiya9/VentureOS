import { PublicNavbar } from "@/components/public/public-navbar";
import { PublicFooter } from "@/components/public/public-footer";

export default function TalentMarketplaceScreen() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-surface font-body text-on-surface">
      <PublicNavbar />
      <div className="relative">{
  <div className="min-h-[1024px] flex flex-col bg-surface" data-stitch-vh="min-h-[1024px]===min-h-screen">

    
    

    <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 md:px-6 lg:px-8 py-10 lg:py-14 flex flex-col gap-10">

      
      <section className="flex flex-col gap-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-surface mb-2" data-design-text-token="display-lg">Build something meaningful.</h1>
            <p className="font-body text-body-lg text-on-surface-variant" data-design-text-token="body-lg">Explore 640+ engineering, product, internship, and co-founder roles at verified startups.</p>
          </div>
          <span className="font-mono text-mono-sm text-on-primary-container tabular-nums" data-design-text-token="mono-sm">642 Open Roles</span>
        </div>

        <div className="bg-surface-container border border-outline rounded-xl p-4 lg:p-5 flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4 relative flex items-center">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3.5 pointer-events-none">search</span>
              <input type="search" placeholder="Search role, skill (Rust, PyTorch, Figma), or startup..." className="w-full pl-10 pr-3.5 py-2.5 rounded bg-surface-container-low border border-outline text-on-surface placeholder-on-surface-variant/60 font-body text-body-md focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary" />
            </div>
            <div className="md:col-span-2">
              <select aria-label="Filter by work mode" className="w-full px-3.5 py-2.5 rounded bg-surface-container-low border border-outline text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary">
                <option>Any Work Mode</option>
                <option>Remote</option>
                <option>Hybrid</option>
                <option>On-site</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <select aria-label="Filter by employment type" className="w-full px-3.5 py-2.5 rounded bg-surface-container-low border border-outline text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary">
                <option>All Types</option>
                <option>Full-time</option>
                <option>Internship</option>
                <option>Co-Founder</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <select aria-label="Filter by salary range" className="w-full px-3.5 py-2.5 rounded bg-surface-container-low border border-outline text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary">
                <option>Any Salary</option>
                <option>$80K – $120K</option>
                <option>$120K – $180K</option>
                <option>$180K+</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <select aria-label="Filter by skills" className="w-full px-3.5 py-2.5 rounded bg-surface-container-low border border-outline text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary">
                <option>All Skills</option>
                <option>TypeScript / Next.js</option>
                <option>Python / PyTorch</option>
                <option>Rust / Systems</option>
                <option>Product Design</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button data-component-id="chip-filter-selected" data-component-type="chip" data-component-variant="filter" aria-pressed="true" type="button" className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary-container border border-primary text-on-primary-container font-label text-label-md">
              <span data-design-text-token="label-md">Full-time</span>
            </button>
            <button data-component-id="chip-action" data-component-type="chip" data-component-variant="action" type="button" className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container-low border border-outline text-on-surface-variant font-label text-label-md hover:border-primary hover:text-on-surface">
              <span data-design-text-token="label-md">Co-Founder Roles</span>
            </button>
            <button data-component-id="chip-action" data-component-type="chip" data-component-variant="action" type="button" className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container-low border border-outline text-on-surface-variant font-label text-label-md hover:border-primary hover:text-on-surface">
              <span data-design-text-token="label-md">Internships</span>
            </button>
            <button data-component-id="chip-with-icon" data-component-type="chip" data-component-variant="with-icon" type="button" className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-accent-container border border-accent/40 text-on-accent-container font-label text-label-md">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">star</span>
              <span data-design-text-token="label-md">Equity Included</span>
            </button>
          </div>
        </div>
      </section>

      
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">

        
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-5 hover:border-primary/60 transition-colors duration-state-change">
          
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1.5">
              <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low border border-outline font-label text-label-sm text-on-surface-variant" data-design-text-token="label-sm">Rust</span>
              <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low border border-outline font-label text-label-sm text-on-surface-variant" data-design-text-token="label-sm">Kafka</span>
              <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low border border-outline font-label text-label-sm text-on-surface-variant" data-design-text-token="label-sm">Kubernetes</span>
            </div>
            <div className="flex items-center justify-between text-on-surface-variant">
              <span className="font-mono text-mono-sm text-on-surface tabular-nums" data-design-text-token="mono-sm">$160K–$210K + 0.4%</span>
              <span className="font-label text-label-sm text-on-primary-container" data-design-text-token="label-sm">Hybrid · Full-time</span>
            </div>
          </div>
          
        </article>

        
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-5 hover:border-primary/60 transition-colors duration-state-change">
          
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1.5">
              <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low border border-outline font-label text-label-sm text-on-surface-variant" data-design-text-token="label-sm">PyTorch</span>
              <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low border border-outline font-label text-label-sm text-on-surface-variant" data-design-text-token="label-sm">Protein Folding</span>
            </div>
            <div className="flex items-center justify-between text-on-surface-variant">
              <span className="font-mono text-mono-sm text-on-surface tabular-nums" data-design-text-token="mono-sm">$185K–$230K + 0.8%</span>
              <span className="font-label text-label-sm text-on-primary-container" data-design-text-token="label-sm">On-site · Full-time</span>
            </div>
          </div>
          
        </article>

        
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-5 hover:border-primary/60 transition-colors duration-state-change">
          
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1.5">
              <span className="px-2.5 py-0.5 rounded-full bg-accent-container text-on-accent-container font-label text-label-sm" data-design-text-token="label-sm">Co-Founder</span>
              <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low border border-outline font-label text-label-sm text-on-surface-variant" data-design-text-token="label-sm">AppSec</span>
              <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low border border-outline font-label text-label-sm text-on-surface-variant" data-design-text-token="label-sm">Go</span>
            </div>
            <div className="flex items-center justify-between text-on-surface-variant">
              <span className="font-mono text-mono-sm text-on-surface tabular-nums" data-design-text-token="mono-sm">$120K + 15–25% Equity</span>
              <span className="font-label text-label-sm text-on-primary-container" data-design-text-token="label-sm">Hybrid · Co-Founder</span>
            </div>
          </div>
          
        </article>

        
        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col justify-between gap-5 hover:border-primary/60 transition-colors duration-state-change">
          
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1.5">
              <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm" data-design-text-token="label-sm">Internship</span>
              <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low border border-outline font-label text-label-sm text-on-surface-variant" data-design-text-token="label-sm">TypeScript</span>
              <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low border border-outline font-label text-label-sm text-on-surface-variant" data-design-text-token="label-sm">Next.js</span>
            </div>
            <div className="flex items-center justify-between text-on-surface-variant">
              <span className="font-mono text-mono-sm text-on-surface tabular-nums" data-design-text-token="mono-sm">$3,500 / month</span>
              <span className="font-label text-label-sm text-on-primary-container" data-design-text-token="label-sm">Remote · 12 Weeks</span>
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

