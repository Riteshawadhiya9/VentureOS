import Link from "next/link";
import { PublicNavbar } from "@/components/public/public-navbar";
import { PublicFooter } from "@/components/public/public-footer";

export default function FundingOpportunityDetailsScreen() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-surface font-body text-on-surface">
      <PublicNavbar />
      <div className="relative">{
  <div className="min-h-[1024px] flex flex-col bg-surface" data-stitch-vh="min-h-[1024px]===min-h-screen">

    
    

    <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 md:px-6 lg:px-8 py-10 flex flex-col gap-8">
      <Link href="/funding" className="inline-flex items-center gap-2 self-start text-on-surface-variant hover:text-on-surface font-label text-label-lg">
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
        <span data-design-text-token="label-lg">Back to Funding Opportunities</span>
      </Link>

      
      <section className="bg-surface-container border border-outline rounded-xl p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-accent-container text-on-accent-container font-label text-label-sm">Non-Dilutive Grant</span>
            <span className="px-3 py-1 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">Open · Cohort 2027</span>
          </div>
          <h1 className="font-headline text-headline-lg text-on-surface text-balance" data-design-text-token="headline-lg">DeepTech Climate Innovation Grant</h1>
          <p className="font-body text-body-lg text-on-surface-variant" data-design-text-token="body-lg">Department of Science &amp; Clean Energy · Up to $500,000 non-dilutive capital</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button data-component-id="button-secondary" data-component-type="button" data-component-variant="secondary" type="button" className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-surface-container border border-outline text-on-surface font-label text-label-lg hover:border-accent">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">bookmark</span>
            <span data-design-text-token="label-lg">Save Program</span>
          </button>
          <Link href="#" data-component-id="button-primary" data-component-type="button" data-component-variant="primary" className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover">
            <span data-design-text-token="label-lg">Apply on Official Portal</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">open_in_new</span>
          </Link>
        </div>
      </section>

      
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 flex flex-col gap-6">
          <section className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col gap-3">
            <h2 className="font-headline text-headline-sm text-on-surface" data-design-text-token="headline-sm">Program Overview</h2>
            <p className="font-body text-body-md text-on-surface-variant text-pretty" data-design-text-token="body-md">
              Supports early-stage hardware, synthetic biology, and grid-scale decarbonization startups moving from TRL 4 lab validation to TRL 6 commercial pilot deployment. Selected ventures receive milestone-based grant tranches plus access to national testing facilities.
            </p>
          </section>

          <section className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm text-on-surface" data-design-text-token="headline-sm">Eligibility Criteria</h2>
            <ul className="flex flex-col gap-2.5">
              <li className="flex items-start gap-2.5 font-body text-body-md text-on-surface-variant">
                <span className="material-symbols-outlined text-[18px] text-on-primary-container shrink-0 mt-0.5" aria-hidden="true">check_circle</span>
                <span>Incorporated startup under 5 years old with DPIIT or equivalent deep-tech registration.</span>
              </li>
              <li className="flex items-start gap-2.5 font-body text-body-md text-on-surface-variant">
                <span className="material-symbols-outlined text-[18px] text-on-primary-container shrink-0 mt-0.5" aria-hidden="true">check_circle</span>
                <span>Working prototype or validated bench-scale data in ClimateTech, SynBio, or Clean Energy.</span>
              </li>
              <li className="flex items-start gap-2.5 font-body text-body-md text-on-surface-variant">
                <span className="material-symbols-outlined text-[18px] text-on-primary-container shrink-0 mt-0.5" aria-hidden="true">check_circle</span>
                <span>At least one full-time technical founder committed for the 18-month grant term.</span>
              </li>
            </ul>
          </section>

          <section className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col gap-3">
            <h2 className="font-headline text-headline-sm text-on-surface" data-design-text-token="headline-sm">Required Documents</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded bg-surface-container-low border border-outline font-body text-body-sm text-on-surface">1. Technical Proposal (max 10 pages PDF)</div>
              <div className="p-3.5 rounded bg-surface-container-low border border-outline font-body text-body-sm text-on-surface">2. 18-Month Milestone &amp; Budget Sheet</div>
              <div className="p-3.5 rounded bg-surface-container-low border border-outline font-body text-body-sm text-on-surface">3. Certificate of Incorporation</div>
              <div className="p-3.5 rounded bg-surface-container-low border border-outline font-body text-body-sm text-on-surface">4. Founders&#39; CVs &amp; IP Ownership Declaration</div>
            </div>
          </section>
        </div>

        
        <aside className="lg:col-span-4 flex flex-col gap-4">
          <div className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm text-on-surface" data-design-text-token="headline-sm">Key Deadlines</h2>
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between py-2 border-b border-outline">
                <span className="font-body text-body-sm text-on-surface-variant">Applications Close</span>
                <span className="font-mono text-mono-sm text-accent tabular-nums">Jan 15, 2027</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-outline">
                <span className="font-body text-body-sm text-on-surface-variant">Technical Jury Pitch</span>
                <span className="font-mono text-mono-sm text-on-surface tabular-nums">Feb 12, 2027</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="font-body text-body-sm text-on-surface-variant">First Tranche Disbursal</span>
                <span className="font-mono text-mono-sm text-on-primary-container tabular-nums">Mar 20, 2027</span>
              </div>
            </div>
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

