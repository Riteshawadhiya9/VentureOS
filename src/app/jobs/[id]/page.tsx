import Link from "next/link";
import { PublicNavbar } from "@/components/public/public-navbar";
import { PublicFooter } from "@/components/public/public-footer";

export default function JobDetailsScreen() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-surface font-body text-on-surface">
      <PublicNavbar />
      <div className="relative">{
  <div className="min-h-[1024px] flex flex-col bg-surface" data-stitch-vh="min-h-[1024px]===min-h-screen">

    
    

    <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 md:px-6 lg:px-8 py-8 lg:py-12 flex flex-col gap-8">

      
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-on-surface-variant">
        <Link href="/jobs" className="inline-flex items-center gap-1.5 font-label text-label-md hover:text-on-surface" data-design-text-token="label-md">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_back</span>
          <span>Talent Marketplace</span>
        </Link>
        <span className="font-label text-label-md" data-design-text-token="label-md">/</span>
        <span className="font-label text-label-md text-on-surface" data-design-text-token="label-md">Staff Distributed Systems Engineer</span>
      </nav>

      
      <section className="bg-surface-container border border-outline rounded-xl p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-5">
          <div className="w-16 h-16 rounded-xl bg-primary-container border border-primary/50 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-on-primary-container text-[30px]" aria-hidden="true">bolt</span>
          </div>
          <div className="flex flex-col gap-1.5">
            <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-surface" data-design-text-token="display-lg">Staff Distributed Systems Engineer</h1>
            <div className="flex flex-wrap items-center gap-3 text-on-surface-variant">
              <Link href="/startups/aethergrid-energy" className="font-title text-title-md text-on-primary-container hover:underline" data-design-text-token="title-md">AetherGrid Energy</Link>
              <span className="font-body text-body-md" data-design-text-token="body-md">· Bengaluru (Hybrid) · Full-time</span>
            </div>
            <p className="font-mono text-mono-sm text-accent tabular-nums mt-1" data-design-text-token="mono-sm">$160,000 – $210,000 + 0.40% Equity</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" className="px-4 py-2.5 rounded bg-surface-container-low border border-outline text-on-surface font-label text-label-lg hover:border-accent">
            <span data-design-text-token="label-lg">Save role</span>
          </button>
          <Link href="#apply-form" className="inline-flex items-center justify-center px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover">
            <span data-design-text-token="label-lg">Apply now</span>
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

        
        <div className="lg:col-span-8 flex flex-col gap-8">

          <section className="bg-surface-container border border-outline rounded-xl p-6 lg:p-8 flex flex-col gap-6">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface mb-3" data-design-text-token="headline-md">Role overview</h2>
              <p className="font-body text-body-lg text-on-surface-variant text-pretty" data-design-text-token="body-lg">
                We are looking for a Staff Distributed Systems Engineer to architect our real-time microgrid telemetry backbone. You will design fault-tolerant ingestion pipelines processing 2M+ events per second from edge controllers across 42 industrial campuses.
              </p>
            </div>

            <div>
              <h3 className="font-title text-title-lg text-on-surface mb-3" data-design-text-token="title-lg">Required skills &amp; experience</h3>
              <div className="flex flex-wrap gap-2 mb-4">
                <span className="px-3 py-1 rounded-full bg-surface-container-low border border-outline font-label text-label-md text-on-surface" data-design-text-token="label-md">Rust</span>
                <span className="px-3 py-1 rounded-full bg-surface-container-low border border-outline font-label text-label-md text-on-surface" data-design-text-token="label-md">Apache Kafka</span>
                <span className="px-3 py-1 rounded-full bg-surface-container-low border border-outline font-label text-label-md text-on-surface" data-design-text-token="label-md">Kubernetes</span>
                <span className="px-3 py-1 rounded-full bg-surface-container-low border border-outline font-label text-label-md text-on-surface" data-design-text-token="label-md">TimescaleDB</span>
                <span className="px-3 py-1 rounded-full bg-surface-container-low border border-outline font-label text-label-md text-on-surface" data-design-text-token="label-md">gRPC</span>
              </div>
              <ul className="flex flex-col gap-2 font-body text-body-md text-on-surface-variant list-disc pl-5">
                <li>7+ years building high-throughput distributed data systems or IoT telemetry platforms.</li>
                <li>Deep fluency in Rust or Go, consensus protocols, and deterministic failover design.</li>
                <li>Track record mentoring senior engineers and owning production SLAs above 99.99%.</li>
              </ul>
            </div>

            <div className="pt-4 border-t border-outline-variant">
              <h3 className="font-title text-title-lg text-on-surface mb-3" data-design-text-token="title-lg">Compensation &amp; benefits</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-surface-container-low border border-outline-variant">
                  <p className="font-title text-title-md text-on-surface" data-design-text-token="title-md">Meaningful Equity</p>
                  <p className="font-body text-body-sm text-on-surface-variant mt-1" data-design-text-token="body-sm">0.40% ESOP with 10-year post-termination exercise window.</p>
                </div>
                <div className="p-4 rounded-lg bg-surface-container-low border border-outline-variant">
                  <p className="font-title text-title-md text-on-surface" data-design-text-token="title-md">Health &amp; Learning</p>
                  <p className="font-body text-body-sm text-on-surface-variant mt-1" data-design-text-token="body-sm">Comprehensive family medical cover + $3,000 annual hardware/research budget.</p>
                </div>
              </div>
            </div>
          </section>

          
          <section id="apply-form" className="bg-surface-container border border-outline rounded-xl p-6 lg:p-8 flex flex-col gap-6">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface" data-design-text-token="headline-md">Submit application</h2>
              <p className="font-body text-body-md text-on-surface-variant mt-1" data-design-text-token="body-md">Your VentureOS profile and resume are shared directly with Rohan Verma &amp; Kavya Nair.</p>
            </div>
            <form className="flex flex-col gap-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <label className="flex flex-col gap-1.5">
                  <span data-design-text-token="label-md" className="font-label text-label-md text-on-surface">Full name</span>
                  <input type="text" placeholder="Siddharth Kulkarni" className="w-full px-3.5 py-2.5 rounded bg-surface-container-low border border-outline text-on-surface placeholder-on-surface-variant/60 font-body text-body-md focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary" />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span data-design-text-token="label-md" className="font-label text-label-md text-on-surface">Email address</span>
                  <input type="email" placeholder="siddharth@systems.dev" className="w-full px-3.5 py-2.5 rounded bg-surface-container-low border border-outline text-on-surface placeholder-on-surface-variant/60 font-body text-body-md focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary" />
                </label>
              </div>
              <label className="flex flex-col gap-1.5">
                <span data-design-text-token="label-md" className="font-label text-label-md text-on-surface">GitHub / Portfolio URL</span>
                <input type="url" placeholder="https://github.com/siddharthk" className="w-full px-3.5 py-2.5 rounded bg-surface-container-low border border-outline text-on-surface placeholder-on-surface-variant/60 font-body text-body-md focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary" />
              </label>
              <div className="border border-dashed border-outline rounded-lg p-5 bg-surface-container-low flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-accent text-[24px]" aria-hidden="true">upload_file</span>
                  <div>
                    <p className="font-title text-title-md text-on-surface" data-design-text-token="title-md">Resume / CV (PDF)</p>
                    <p className="font-body text-body-sm text-on-surface-variant" data-design-text-token="body-sm">Max 10 MB</p>
                  </div>
                </div>
                <button type="button" className="px-4 py-2 rounded bg-surface-container border border-outline text-on-surface font-label text-label-md hover:border-primary">
                  <span data-design-text-token="label-md">Upload resume</span>
                </button>
              </div>
              <button type="button" className="w-full sm:w-fit px-6 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover">
                <span data-design-text-token="label-lg">Submit application</span>
              </button>
            </form>
          </section>

        </div>

        
        <aside className="lg:col-span-4 flex flex-col gap-6">
          <div className="bg-surface-container border border-outline rounded-xl p-6 flex flex-col gap-4">
            <h2 className="font-title text-title-lg text-on-surface" data-design-text-token="title-lg">About AetherGrid Energy</h2>
            <p className="font-body text-body-md text-on-surface-variant" data-design-text-token="body-md">
              Series A CleanTech venture building autonomous microgrid orchestration for industrial parks across APAC.
            </p>
            <dl className="flex flex-col gap-3 pt-3 border-t border-outline-variant">
              <div className="flex items-center justify-between">
                <dt className="font-body text-body-sm text-on-surface-variant" data-design-text-token="body-sm">Stage</dt>
                <dd className="font-label text-label-md text-on-surface" data-design-text-token="label-md">Series A ($6.5M)</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="font-body text-body-sm text-on-surface-variant" data-design-text-token="body-sm">Team Size</dt>
                <dd className="font-mono text-mono-sm text-on-surface tabular-nums" data-design-text-token="mono-sm">28 Members</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="font-body text-body-sm text-on-surface-variant" data-design-text-token="body-sm">Work Mode</dt>
                <dd className="font-label text-label-md text-on-primary-container" data-design-text-token="label-md">Hybrid · Bengaluru</dd>
              </div>
            </dl>
            <Link href="/startups/aethergrid-energy" className="w-full px-4 py-2.5 rounded bg-surface-container-low border border-outline text-on-surface font-label text-label-md hover:border-primary text-center">
              <span data-design-text-token="label-md">View startup profile</span>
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

