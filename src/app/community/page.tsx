import Image from "next/image";
import Link from "next/link";
import { PublicNavbar } from "@/components/public/public-navbar";
import { PublicFooter } from "@/components/public/public-footer";

export default function CommunityFeedScreen() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-surface font-body text-on-surface">
      <PublicNavbar />
      <div className="relative">{
  <div className="min-h-[1024px] flex bg-surface" data-stitch-vh="min-h-[1024px]===min-h-screen">

    
    <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-outline bg-surface-container-low min-h-[1024px] justify-between p-4" data-stitch-vh="min-h-[1024px]===min-h-screen">
      <div className="flex flex-col gap-6">
        <Link href="/" className="flex items-center gap-2.5 px-2.5 py-1.5">
          <div className="w-8 h-8 rounded-md bg-primary-container border border-primary/50 flex items-center justify-center">
            <span className="material-symbols-outlined text-accent text-[18px]" aria-hidden="true">change_history</span>
          </div>
          <span className="font-display text-headline-sm text-on-surface" data-design-text-token="headline-sm">VentureOS</span>
        </Link>

        <nav aria-label="Workspace navigation" className="flex flex-col gap-1">
          <Link href="/" className="flex items-center gap-3 px-3 py-2 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container font-label text-label-lg">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">dashboard</span>
            <span data-design-text-token="label-lg">Overview</span>
          </Link>
          <Link href="#" className="flex items-center gap-3 px-3 py-2 rounded bg-primary-container text-on-primary-container font-label text-label-lg">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">forum</span>
            <span data-design-text-token="label-lg">Community</span>
          </Link>
          <Link href="/startups" className="flex items-center gap-3 px-3 py-2 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container font-label text-label-lg">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">rocket_launch</span>
            <span data-design-text-token="label-lg">Startups</span>
          </Link>
          <Link href="/investors" className="flex items-center gap-3 px-3 py-2 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container font-label text-label-lg">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">account_balance_wallet</span>
            <span data-design-text-token="label-lg">Investors</span>
          </Link>
          <Link href="/" className="flex items-center justify-between px-3 py-2 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container font-label text-label-lg">
            <span className="flex items-center gap-3">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chat_bubble</span>
              <span data-design-text-token="label-lg">Messages</span>
            </span>
            <span className="w-2 h-2 rounded-full bg-primary"></span>
          </Link>
          <Link href="/" className="flex items-center gap-3 px-3 py-2 rounded text-accent hover:bg-surface-container font-label text-label-lg">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">auto_awesome</span>
            <span data-design-text-token="label-lg">Venture Copilot</span>
          </Link>
        </nav>
      </div>

      <div className="p-3 rounded-lg bg-surface-container border border-outline flex items-center gap-3">
        <Image src="/images/stitch-05.jpg" alt="Ananya Rao" className="w-9 h-9 rounded-full object-cover shrink-0" width={1200} height={800} sizes="(max-width: 768px) 100vw, 50vw" />
        <div className="min-w-0">
          <p className="font-label text-label-md text-on-surface truncate" data-design-text-token="label-md">Ananya Rao</p>
          <p className="font-body text-body-sm text-on-surface-variant truncate" data-design-text-token="body-sm">Kinetix BioLabs · Seed</p>
        </div>
      </div>
    </aside>

    
    <div className="flex-1 flex flex-col min-w-0">
      

      <main className="flex-1 max-w-[1200px] w-full mx-auto p-4 md:p-6 lg:p-8 grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">

        
        <div className="xl:col-span-8 flex flex-col gap-6">

          
          <section className="bg-surface-container border border-outline rounded-xl p-5 flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <Image src="/images/stitch-05.jpg" alt="Ananya Rao" className="w-10 h-10 rounded-full object-cover shrink-0" width={1200} height={800} sizes="(max-width: 768px) 100vw, 50vw" />
              <textarea rows={2} placeholder="Share a milestone, ask a founder question, or announce a role..." className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline text-on-surface placeholder-on-surface-variant/60 font-body text-body-md focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary"></textarea>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-outline-variant">
              <div className="flex items-center gap-2">
                <button type="button" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-container-low border border-outline text-on-surface-variant hover:text-on-surface font-label text-label-md">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">image</span>
                  <span data-design-text-token="label-md">Photo</span>
                </button>
                <button type="button" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-container-low border border-outline text-on-surface-variant hover:text-on-surface font-label text-label-md">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">campaign</span>
                  <span data-design-text-token="label-md">Milestone</span>
                </button>
              </div>
              <button type="button" className="px-5 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover">
                <span data-design-text-token="label-md">Publish post</span>
              </button>
            </div>
          </section>

          
          <article className="bg-surface-container border border-outline rounded-xl p-6 flex flex-col gap-4">
            

            <p className="font-body text-body-md text-on-surface text-pretty" data-design-text-token="body-md">
              We just crossed 42 industrial campuses running AetherGrid autonomous microgrid orchestration—cutting peak demand charges by 34% across Tamil Nadu and Karnataka. Huge thanks to our early engineering team and Emerald Peak Ventures.
            </p>

            <div className="rounded-lg overflow-hidden border border-outline">
              <Image src="/images/stitch-03.jpg" alt="AetherGrid hardware lab" className="w-full h-64 object-cover" width={1200} height={800} sizes="(max-width: 768px) 100vw, 50vw" />
            </div>

            
          </article>

          
          <article className="bg-surface-container border border-outline rounded-xl p-6 flex flex-col gap-4">
            

            <p className="font-body text-body-md text-on-surface text-pretty" data-design-text-token="body-md">
              For Seed-stage DeepTech founders: your first 3 design partners matter far more than a 40-slide market sizing deck. Show us one customer willing to pay for a 90-day pilot with clear ROI metrics.
            </p>

            
          </article>

        </div>

        
        <aside className="xl:col-span-4 flex flex-col gap-6">

          
          <section className="bg-surface-container border border-outline rounded-xl p-5 flex flex-col gap-3.5">
            <h2 className="font-title text-title-md text-on-surface" data-design-text-token="title-md">Trending Startup Topics</h2>
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-on-primary-container" data-design-text-token="label-md">#CleanTechGrid</span>
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums" data-design-text-token="mono-sm">184 posts</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-on-primary-container" data-design-text-token="label-md">#SISFSGrants2026</span>
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums" data-design-text-token="mono-sm">142 posts</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-on-primary-container" data-design-text-token="label-md">#EnterprisePricing</span>
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums" data-design-text-token="mono-sm">96 posts</span>
              </div>
            </div>
          </section>

          
          <section className="bg-surface-container border border-outline rounded-xl p-5 flex flex-col gap-4">
            <h2 className="font-title text-title-md text-on-surface" data-design-text-token="title-md">Suggested Connections</h2>
            <div className="flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Image src="/images/stitch-07.jpg" alt="Daniel Vance" className="w-10 h-10 rounded-full object-cover shrink-0" width={1200} height={800} sizes="(max-width: 768px) 100vw, 50vw" />
                  <div className="min-w-0">
                    <p className="font-label text-label-md text-on-surface truncate" data-design-text-token="label-md">Daniel Vance</p>
                    <p className="font-body text-body-sm text-on-surface-variant truncate" data-design-text-token="body-sm">Northstar Capital</p>
                  </div>
                </div>
                <button type="button" className="px-3 py-1.5 rounded bg-surface-container-low border border-outline text-on-surface font-label text-label-sm hover:border-primary shrink-0">Connect</button>
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Image src="/images/stitch-11.jpg" alt="Sofia Alvarez" className="w-10 h-10 rounded-full object-cover shrink-0" width={1200} height={800} sizes="(max-width: 768px) 100vw, 50vw" />
                  <div className="min-w-0">
                    <p className="font-label text-label-md text-on-surface truncate" data-design-text-token="label-md">Sofia Alvarez</p>
                    <p className="font-body text-body-sm text-on-surface-variant truncate" data-design-text-token="body-sm">2x Exited Founder</p>
                  </div>
                </div>
                <button type="button" className="px-3 py-1.5 rounded bg-surface-container-low border border-outline text-on-surface font-label text-label-sm hover:border-primary shrink-0">Connect</button>
              </div>
            </div>
          </section>

          
          <section className="bg-surface-container border border-outline rounded-xl p-5 flex flex-col gap-3.5">
            <h2 className="font-title text-title-md text-on-surface" data-design-text-token="title-md">Upcoming Startup Events</h2>
            <div className="p-3.5 rounded-lg bg-surface-container-low border border-outline-variant flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-accent tabular-nums" data-design-text-token="mono-sm">Dec 12 · Live Virtual</span>
              <p className="font-title text-title-md text-on-surface" data-design-text-token="title-md">Seed Demo Day: DeepTech</p>
              <p className="font-body text-body-sm text-on-surface-variant" data-design-text-token="body-sm">380 founders &amp; 65 active VCs</p>
            </div>
          </section>

        </aside>

      </main>
    </div>

  </div>


}</div>
      <PublicFooter />
    </div>
  );
}
 
