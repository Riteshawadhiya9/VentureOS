import Link from "next/link";

type DemoRoute =
  | "home" | "dashboard" | "dashboard-founder" | "dashboard-investor" | "dashboard-mentor" | "dashboard-talent" | "workspace" | "admin" | "startups" | "investors"
  | "jobs" | "applications" | "mentors" | "funding" | "community" | "messages"
  | "notifications" | "connections" | "copilot" | "settings" | "security"
  | "signin-disabled" | "signup-disabled";

const navigation = [
  ["Dashboard", "/dashboard"],
  ["Startups", "/startups"],
  ["Investors", "/investors"],
  ["Jobs", "/jobs"],
  ["Mentors", "/mentors"],
  ["Funding", "/funding"],
  ["Community", "/community"],
  ["Messages", "/messages"],
  ["Notifications", "/notifications"],
  ["Settings", "/settings"],
] as const;

const pageCopy: Record<DemoRoute, { title: string; description: string; items: string[] }> = {
  home: { title: "Build what’s next, together.", description: "A fictional, local-only tour of the VentureOS startup community.", items: ["Aster Forge is building lower-cost battery recycling.", "Northstar Seed backs practical climate technology.", "Mira Sen is open to product mentorship."] },
  dashboard: { title: "Your venture dashboard", description: "A role-aware overview using sample activity only.", items: ["2 sample opportunities to explore", "1 sample connection awaiting a response", "3 sample updates in your activity feed"] },
  "dashboard-founder": { title: "Founder dashboard", description: "A fictional startup workspace with sample progress and interest.", items: ["Aster Forge · profile completeness example", "2 sample investor interests", "1 fictional job application to review"] },
  "dashboard-investor": { title: "Investor dashboard", description: "Illustrative discovery and connection activity with fictional startups.", items: ["3 sample startups match your interests", "1 sample founder introduction", "2 fictional companies saved for later"] },
  "dashboard-mentor": { title: "Mentor dashboard", description: "A sample view of mentorship activity and conversations.", items: ["2 fictional consultation requests", "1 sample session this week", "Mira Sen · public sample profile"] },
  "dashboard-talent": { title: "Talent dashboard", description: "Example job discovery and application activity.", items: ["3 sample roles match your interests", "2 fictional applications in progress", "1 sample message from a startup"] },
  workspace: { title: "Founder workspace", description: "Illustrative startup, job, resume and pitch-deck tools.", items: ["Aster Forge · startup profile", "Circular Materials Analyst · sample job", "Pitch-deck access stays private in the real product"] },
  admin: { title: "Admin operations", description: "Moderation and review areas are represented with fictional records.", items: ["Sample report queue · no real reports", "Verification approvals are paused", "Admin actions and MFA are disabled in this demo"] },
  startups: { title: "Startup discovery", description: "Browse fictional companies from the demo catalog.", items: ["Aster Forge · Climate technology · Bengaluru", "Morrow Health · Digital health · Pune", "Tandem Harvest · Food systems · Jaipur"] },
  investors: { title: "Investor directory", description: "Sample investor profiles with no real people or contact details.", items: ["Northstar Seed · pre-seed climate and industry", "Canopy Ventures · health and future of work", "Harborlight Capital · inclusive technology"] },
  jobs: { title: "Jobs and internships", description: "Explore invented roles posted by demo startups.", items: ["Circular Materials Analyst · Aster Forge", "Community Research Fellow · Morrow Health", "Product Design Intern · Tandem Harvest"] },
  applications: { title: "Applications", description: "Application states are examples and are not persisted.", items: ["Circular Materials Analyst · Draft example", "Product Design Intern · Submitted example", "No resume uploads are enabled"] },
  mentors: { title: "Mentor network", description: "Sample expertise and availability. Booking and payment are disabled.", items: ["Mira Sen · Product strategy", "Arun Vale · Climate operations", "Nia Park · Early-stage finance"] },
  funding: { title: "Funding opportunities", description: "A small fictional directory for exploring the interface.", items: ["Green Materials Catalyst · closes 30 September", "Local Innovation Fellowship · rolling", "Early Founder Research Grant · opens soon"] },
  community: { title: "Community feed", description: "Fictional posts for the interview walkthrough.", items: ["Aster Forge: We completed our first sample-material run.", "Mira Sen: What helped your team choose its first pilot customer?", "Northstar Seed: Sharing a checklist for thoughtful founder updates."] },
  messages: { title: "Private messages", description: "This page contains sample conversation previews only; no messaging connection is active.", items: ["Mira Sen · Let’s compare pilot interview notes.", "Aster Forge team · The next demo is ready.", "Northstar Seed · Thanks for the short update."] },
  notifications: { title: "Notifications", description: "Sample updates demonstrate recipient-facing notification cards.", items: ["Mira Sen accepted a sample connection request.", "Aster Forge posted a new sample role.", "Your sample funding opportunity closes soon."] },
  connections: { title: "Connections", description: "A fictional network preview with no account actions enabled.", items: ["Mira Sen · Mentor", "Aster Forge · Founder team", "Northstar Seed · Investor"] },
  copilot: { title: "Venture Copilot", description: "AI is disabled. The evidence panel below is a static public-demo example.", items: ["Example question: What does Aster Forge make?", "Example answer: It is a fictional battery-material recovery startup.", "Example source: Demo catalog · Aster Forge profile"] },
  settings: { title: "Profile settings", description: "Account changes, uploads and authentication are disabled.", items: ["Sample profile: Alex Rowan · Talent", "Photo upload and removal are unavailable", "No account or profile data is loaded"] },
  security: { title: "Security settings", description: "Authentication and MFA screens are represented without starting a real session.", items: ["Sign-in is disabled", "No authenticator factors are read or changed", "Admin access remains unavailable"] },
  "signin-disabled": { title: "Sign-in is disabled", description: "This isolated interview demo does not authenticate or load accounts.", items: ["Use the fictional public walkthrough", "No password, OAuth or session request is sent", "Real sign-in remains available only when demo mode is off"] },
  "signup-disabled": { title: "Sign-up is disabled", description: "No accounts are created in this local demo.", items: ["No email address is collected", "No OAuth identity is created", "Continue the walkthrough using the sample role links"] },
};

const route = (value: string | undefined): DemoRoute =>
  value && value in pageCopy ? value as DemoRoute : "home";

export default async function InterviewDemoPage({
  searchParams,
}: {
  searchParams: Promise<{ route?: string }>;
}) {
  const currentRoute = route((await searchParams).route);
  const content = pageCopy[currentRoute];

  return (
    <main className="min-h-screen bg-[#0b1210] text-[#ede9df]">
      <div className="border-b border-[#2a3a32] bg-[#33230f] px-4 py-3 text-center text-sm text-[#f2d79b]">
        Isolated interview demo · fictional content only · no database or account access · signup, uploads and payments disabled
      </div>
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-6 md:grid-cols-[220px_minmax(0,1fr)] md:px-8">
        <aside className="space-y-5">
          <Link href="/" className="block text-xl font-semibold tracking-tight">Venture<span className="text-[#68c69b]">OS</span></Link>
          <p className="text-xs uppercase tracking-[0.18em] text-[#a8b9ad]">Fictional demo account</p>
          <div className="rounded-xl border border-[#2a3a32] bg-[#14231c] p-3">
            <p className="font-medium">Alex Rowan</p>
            <p className="text-sm text-[#a8b9ad]">Talent · sample profile</p>
          </div>
          <nav aria-label="Demo sections" className="grid grid-cols-2 gap-2 md:grid-cols-1">
            {navigation.map(([label, href]) => (
              <Link key={href} href={href} className="rounded-lg border border-[#2a3a32] px-3 py-2 text-sm text-[#c9d5cd] hover:border-[#1d7554] hover:bg-[#14231c]">
                {label}
              </Link>
            ))}
          </nav>
          <div className="border-t border-[#2a3a32] pt-4">
            <p className="mb-2 text-xs uppercase tracking-wider text-[#a8b9ad]">Role previews</p>
            <div className="flex flex-wrap gap-2 text-xs">
              {[["Founder", "/dashboard/founder"], ["Investor", "/dashboard/investor"], ["Mentor", "/dashboard/mentor"], ["Talent", "/dashboard/talent"], ["Admin", "/admin"]].map(([label, href]) => (
                <Link key={href} href={href} className="rounded-full border border-[#2a3a32] px-2.5 py-1.5 hover:border-[#c9a96e]">{label}</Link>
              ))}
            </div>
          </div>
        </aside>

        <section className="min-w-0">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#2a3a32] pb-4">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[#68c69b]">VentureOS · local walkthrough</p>
              <h1 className="mt-1 text-3xl font-semibold">{content.title}</h1>
            </div>
            <span className="rounded-full border border-[#80632e] bg-[#33230f] px-3 py-1.5 text-xs text-[#f2d79b]">Read-only sample</span>
          </div>
          <p className="mb-6 max-w-2xl text-[#a8b9ad]">{content.description}</p>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {content.items.map((item, index) => (
              <article key={item} className="rounded-2xl border border-[#2a3a32] bg-[#14231c] p-5 shadow-sm">
                <p className="mb-4 text-xs uppercase tracking-wider text-[#68c69b]">Sample {String(index + 1).padStart(2, "0")}</p>
                <h2 className="font-medium leading-6">{item}</h2>
                <p className="mt-5 text-xs text-[#a8b9ad]">Fictional demonstration content</p>
              </article>
            ))}
          </div>

          <div className="mt-6 rounded-2xl border border-[#2a3a32] bg-[#101a15] p-5">
            <h2 className="font-medium">Safe demo controls</h2>
            <p className="mt-2 text-sm text-[#a8b9ad]">This mode is local-only and read-only. Requests to every application API are blocked, and form/server-action writes are rejected before application handlers run.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-full bg-[#20352a] px-3 py-1.5 text-xs text-[#bde7ce]">No Supabase requests</span>
              <span className="rounded-full bg-[#20352a] px-3 py-1.5 text-xs text-[#bde7ce]">No real profiles</span>
              <span className="rounded-full bg-[#33230f] px-3 py-1.5 text-xs text-[#f2d79b]">Payments disabled</span>
              <span className="rounded-full bg-[#33230f] px-3 py-1.5 text-xs text-[#f2d79b]">Uploads disabled</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
