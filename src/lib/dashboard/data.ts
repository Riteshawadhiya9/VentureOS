import "server-only";

import { notFound, redirect } from "next/navigation";
import { AUTH_ROLES, destination } from "@/lib/auth/routing";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { profileSummaries } from "@/lib/profile/summaries";
import type { DashboardData, DashboardRole, DashboardRow, Metric, Panel, ReadState } from "./types";

type Client = Awaited<ReturnType<typeof createSupabaseServerClient>>;
type Failure = { code?: string } | null;
const countOptions = { count: "exact", head: true } as const;
const LIMIT = 6;
const failureState = (error: Failure): ReadState => error?.code === "42501" || error?.code === "PGRST301" ? "denied" : "error";
const date = (value: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(value)) + " UTC";

async function metric(label: string, detail: string, query: PromiseLike<{ count: number | null; error: Failure }>): Promise<Metric> {
  try {
    const result = await query;
    return { label, detail, value: result.error ? null : result.count, state: result.error ? failureState(result.error) : result.count === null ? "error" : "ready" };
  } catch { return { label, detail, value: null, state: "error" }; }
}

async function panel<T>(config: Omit<Panel, "rows" | "state">, query: PromiseLike<{ data: T[] | null; error: Failure }>, row: (item: T) => DashboardRow): Promise<Panel> {
  try {
    const result = await query;
    return { ...config, rows: result.error ? [] : (result.data ?? []).map(row), state: result.error ? failureState(result.error) : "ready" };
  } catch { return { ...config, rows: [], state: "error" }; }
}

function connections(client: Client, id: string) {
  return metric("Connection requests", "Pending requests sent to you", client.from("connections").select("id", countOptions).eq("recipient_id", id).eq("status", "pending"));
}

function activity(client: Client, id: string) {
  return panel({ id: "activity", title: "Recent activity", description: "Your six latest notifications. Refresh to check for updates.", empty: "No notifications yet. Updates for your account will appear here.", columns: ["Update", "Received"] },
    client.from("notifications").select("id,kind,created_at,read_at").eq("recipient_id", id).order("created_at", { ascending: false }).order("id").limit(LIMIT),
    row => ({ id: row.id, cells: [row.kind.replaceAll("_", " "), date(row.created_at)], status: row.read_at ? "read" : "unread" }));
}

function bookings(client: Client, id: string) {
  return panel({ id: "sessions", title: "Mentorship bookings", description: "Your six latest requests and sessions. Review or cancel them in Manage mentorship. All times in UTC.", empty: "No mentorship bookings yet. Browse mentors to request a session.", columns: ["Booking", "Scheduled for"] },
    client.from("bookings").select("id,status,mentor_slots(starts_at)").eq("requester_id", id).order("updated_at", { ascending: false }).order("id").limit(LIMIT),
    row => ({ id: row.id, cells: [`Booking ${row.id.slice(0, 8)}`, row.mentor_slots ? date(row.mentor_slots.starts_at) : "Schedule unavailable to this account"], status: row.status }));
}

async function discovery(client: Client, id: string): Promise<Panel> {
  const config = { id: "discovery", title: "Startup discovery", description: "Latest published startups. Set your sectors and stages in Account settings to narrow these results.", empty: "No published startups match your saved sectors and stages. You can update these preferences in Account settings.", columns: ["Startup", "Sector / stage"] };
  try {
    const profile = await client.from("investor_profiles").select("sectors,stages").eq("user_id", id).maybeSingle();
    if (profile.error) return { ...config, rows: [], state: failureState(profile.error) };
    let query = client.from("startups").select("id,name,industry,stage,status").eq("status", "published");
    if (profile.data?.sectors.length) query = query.in("industry", profile.data.sectors);
    if (profile.data?.stages.length) query = query.in("stage", profile.data.stages);
    const filtered = Boolean(profile.data?.sectors.length || profile.data?.stages.length);
    return panel({ ...config, description: filtered ? "Six latest published startups matching your saved sectors and stages by exact label. No investment recommendation is implied." : config.description }, query.order("created_at", { ascending: false }).order("id").limit(LIMIT),
      row => ({ id: row.id, cells: [row.name, [row.industry, row.stage].filter(Boolean).join(" / ") || "Not specified"], status: row.status }));
  } catch { return { ...config, rows: [], state: "error" }; }
}

async function jobMatches(client: Client, id: string): Promise<Panel> {
  const config = { id: "jobs", title: "Job matches", description: "Latest published jobs. Add skills in Account settings to see matching roles.", empty: "No published jobs match your skills yet. Update your skills in Account settings or check back later.", columns: ["Role", "Location"] };
  try {
    const profile = await client.from("talent_profiles").select("skills").eq("user_id", id).maybeSingle();
    if (profile.error) return { ...config, rows: [], state: failureState(profile.error) };
    let query = client.from("jobs").select("id,title,location,employment_type").eq("status", "published");
    if (profile.data?.skills.length) query = query.overlaps("skills", profile.data.skills);
    return panel({ ...config, description: profile.data?.skills.length ? "Six latest published roles with at least one exact skill match to your saved profile." : config.description }, query.order("created_at", { ascending: false }).order("id").limit(LIMIT),
      row => ({ id: row.id, cells: [row.title, row.location || "Not specified"], status: row.employment_type || "Not specified" }));
  } catch { return { ...config, rows: [], state: "error" }; }
}

function savedOpportunities(client: Client, id: string) {
  return panel({ id: "saved", title: "Saved opportunities", description: "Your six latest bookmarks. Listings that are no longer visible remain labeled unavailable.", empty: "No saved opportunities yet. Your saved jobs, startups, mentors and funding opportunities will appear here.", columns: ["Opportunity", "Saved"] }, (async () => {
    const saved = await client.from("saved_items").select("entity_id,entity_type,created_at").eq("user_id", id).order("created_at", { ascending: false }).order("entity_type").order("entity_id").limit(LIMIT);
    if (saved.error || !saved.data?.length) return { data: [], error: saved.error };
    const ids = (kind: string) => saved.data.filter(item => item.entity_type === kind).map(item => item.entity_id);
    const [jobs, startups, funding, mentors] = await Promise.all([
      ids("job").length ? client.from("jobs").select("id,title").in("id", ids("job")) : { data: [], error: null },
      ids("startup").length ? client.from("startups").select("id,name").in("id", ids("startup")) : { data: [], error: null },
      ids("funding").length ? client.from("funding_opportunities").select("id,title").in("id", ids("funding")) : { data: [], error: null },
      ids("mentor").length ? client.from("mentor_profiles").select("user_id,profiles(name)").in("user_id", ids("mentor")) : { data: [], error: null },
    ]);
    return { error: jobs.error || startups.error || funding.error || mentors.error, data: saved.data.map(item => ({ ...item, title: item.entity_type === "job" ? jobs.data?.find(target => target.id === item.entity_id)?.title : item.entity_type === "startup" ? startups.data?.find(target => target.id === item.entity_id)?.name : item.entity_type === "funding" ? funding.data?.find(target => target.id === item.entity_id)?.title : mentors.data?.find(target => target.user_id === item.entity_id)?.profiles?.name })) };
  })(), row => ({ id: `${row.entity_type}-${row.entity_id}`, cells: [row.title || "Listing no longer available", date(row.created_at)], status: row.entity_type }));
}

async function founder(client: Client, id: string): Promise<DashboardData> {
  const [metrics, panels] = await Promise.all([
    Promise.all([
      metric("My startups", "All statuses · owned by you", client.from("startups").select("id", countOptions).eq("owner_id", id)),
      metric("Published jobs", "At startups you own", client.from("jobs").select("id,startups!inner(owner_id)", countOptions).eq("startups.owner_id", id).eq("status", "published")),
      metric("Applications received", "All statuses · for your startups", client.from("applications").select("id,jobs!inner(startups!inner(owner_id))", countOptions).eq("jobs.startups.owner_id", id)),
      connections(client, id),
    ]),
    Promise.all([
      panel({ id: "startups", title: "My startups", description: "Your six most recently updated startups. Manage all of your ventures from My startups.", empty: "You do not have a startup record yet. Create your first draft from the quick actions below.", columns: ["Startup", "Industry / stage"] },
        client.from("startups").select("id,name,industry,stage,status").eq("owner_id", id).order("updated_at", { ascending: false }).order("id").limit(LIMIT),
        row => ({ id: row.id, cells: [row.name, [row.industry, row.stage].filter(Boolean).join(" / ") || "Not specified"], status: row.status })),
      bookings(client, id),
      Promise.resolve<Panel>({ id: "interests", title: "Investor interest", description: "Founder access to investment-interest records is not available in this release. These records are currently private to the investor who created them.", empty: "", columns: ["Investor", "Startup"], rows: [], state: "unavailable" }),
      panel({ id: "funding", title: "Funding tracked", description: "Your six most recently updated funding tracking records. These do not submit applications to external programs.", empty: "No funding opportunities tracked yet. Your personal funding tracking records will appear here.", columns: ["Opportunity", "Updated"] },
        client.from("funding_tracking").select("opportunity_id,status,updated_at,funding_opportunities(title)").eq("user_id", id).order("updated_at", { ascending: false }).order("opportunity_id").limit(LIMIT),
        row => ({ id: row.opportunity_id, cells: [row.funding_opportunities?.title ?? "Opportunity no longer available", date(row.updated_at)], status: row.status })),
      panel({ id: "applications", title: "Recent applications received", description: "Six latest applications to jobs at startups you own.", empty: "No applications received yet. Applications to your startup jobs will appear here.", columns: ["Role", "Received"] },
        client.from("applications").select("id,created_at,status,jobs!inner(title,startups!inner(owner_id))").eq("jobs.startups.owner_id", id).order("created_at", { ascending: false }).order("id").limit(LIMIT),
        row => ({ id: row.id, cells: [row.jobs.title, date(row.created_at)], status: row.status })),
      activity(client, id),
    ]),
  ]);
  return { metrics, panels };
}

async function investor(client: Client, id: string, now: string): Promise<DashboardData> {
  const [metrics, panels] = await Promise.all([
    Promise.all([
      metric("Saved watchlist", "Startup bookmarks in your account", client.from("saved_items").select("entity_id", countOptions).eq("user_id", id).eq("entity_type", "startup")),
      metric("Active interests", "Your nonbinding startup interests", client.from("investment_interests").select("startup_id", countOptions).eq("investor_id", id).eq("status", "interested")),
      metric("Deck access granted", "Active decks · unexpired approvals", client.from("document_access").select("document_id,documents!inner(kind,status)", countOptions).eq("requester_id", id).eq("status", "approved").eq("documents.kind", "pitch_deck").eq("documents.status", "active").or(`expires_at.is.null,expires_at.gt.${now}`)),
      connections(client, id),
    ]),
    Promise.all([
      discovery(client, id),
      panel({ id: "interests", title: "Startup interests", description: "Your six most recent interests. These are nonbinding expressions of interest.", empty: "No startup interests recorded yet. Your saved interest records will appear here.", columns: ["Startup", "Recorded"] },
        client.from("investment_interests").select("startup_id,status,created_at,startups(name,industry)").eq("investor_id", id).order("created_at", { ascending: false }).order("startup_id").limit(LIMIT),
        row => ({ id: row.startup_id, cells: [row.startups?.name ?? "Startup no longer available", date(row.created_at)], status: row.status })),
      bookings(client, id),
      panel({ id: "watchlist", title: "Saved watchlist", description: "Your six most recent startup bookmarks. Unavailable listings are retained as bookmarks.", empty: "No saved startups yet. Your startup bookmarks will appear here.", columns: ["Startup", "Saved"] },
        // Saved targets are polymorphic, so hydrate only this bounded page through RLS.
        (async () => {
          const saved = await client.from("saved_items").select("entity_id,created_at").eq("user_id", id).eq("entity_type", "startup").order("created_at", { ascending: false }).order("entity_id").limit(LIMIT);
          if (saved.error || !saved.data?.length) return { data: [], error: saved.error };
          const targets = await client.from("startups").select("id,name,industry,stage").in("id", saved.data.map(item => item.entity_id));
          return { error: targets.error, data: saved.data.map(item => ({ ...item, startup: targets.data?.find(target => target.id === item.entity_id) })) };
        })(),
        row => ({ id: row.entity_id, cells: [row.startup?.name ?? "Startup no longer available", date(row.created_at)], status: row.startup ? [row.startup.industry, row.startup.stage].filter(Boolean).join(" / ") || "saved" : "unavailable" })),
      activity(client, id),
    ]),
  ]);
  return { metrics, panels };
}

async function mentorBookingRows(client: Client, id: string, status: "requested" | "accepted", now: string) {
  let query = client.from("bookings").select("id,status,requester_id,mentor_slots!inner(mentor_id,starts_at)")
    .eq("mentor_slots.mentor_id", id).eq("status", status);
  query = status === "requested" ? query.order("created_at", { ascending: false })
    : query.gte("mentor_slots.starts_at", now).order("mentor_slots(starts_at)");
  const { data, error } = await query.order("id").limit(LIMIT);
  const people = await profileSummaries(client, (data ?? []).map(row => row.requester_id));
  return { error, data: (data ?? []).map(row => ({ ...row, profiles: people.get(row.requester_id) })) };
}

async function mentor(client: Client, id: string, now: string): Promise<DashboardData> {
  const [metrics, panels] = await Promise.all([
    Promise.all([
      metric("Upcoming sessions", "Accepted · starting in the future", client.from("bookings").select("id,mentor_slots!inner(mentor_id,starts_at)", countOptions).eq("mentor_slots.mentor_id", id).gte("mentor_slots.starts_at", now).eq("status", "accepted")),
      metric("Pending requests", "Requested bookings for your slots", client.from("bookings").select("id,mentor_slots!inner(mentor_id)", countOptions).eq("mentor_slots.mentor_id", id).eq("status", "requested")),
      metric("Completed sessions", "Bookings marked completed", client.from("bookings").select("id,mentor_slots!inner(mentor_id)", countOptions).eq("mentor_slots.mentor_id", id).eq("status", "completed")),
      metric("Published availability", "Future published slots, including those with active requests", client.from("mentor_slots").select("id", countOptions).eq("mentor_id", id).eq("status", "available").gte("starts_at", now)),
    ]),
    Promise.all([
      panel({ id: "requests", title: "Booking requests", description: "Six latest requests. Accept or decline pending requests in Manage mentorship.", empty: "No pending booking requests. New requests for your sessions will appear here.", columns: ["Requester", "Scheduled for"] },
        mentorBookingRows(client, id, "requested", now),
        row => ({ id: row.id, cells: [row.profiles?.name || "Member", date(row.mentor_slots.starts_at)], status: row.status })),
      panel({ id: "availability", title: "Published availability", description: "Your next six available slots, including slots with pending requests. Publish or withdraw availability in Manage mentorship. All times in UTC.", empty: "No upcoming availability published. Add a slot from Manage mentorship.", columns: ["Starts", "Ends"] },
        client.from("mentor_slots").select("id,starts_at,ends_at,status").eq("mentor_id", id).eq("status", "available").gte("starts_at", now).order("starts_at").order("id").limit(LIMIT),
        row => ({ id: row.id, cells: [date(row.starts_at), date(row.ends_at)], status: row.status })),
      panel({ id: "sessions", title: "Confirmed upcoming sessions", description: "Next six accepted sessions. All times in UTC.", empty: "No upcoming accepted sessions. Confirmed bookings will appear here.", columns: ["Requester", "Scheduled for"] },
        mentorBookingRows(client, id, "accepted", now),
        row => ({ id: row.id, cells: [row.profiles?.name || "Member", date(row.mentor_slots.starts_at)], status: row.status })),
      activity(client, id),
    ]),
  ]);
  return { metrics, panels };
}

async function talent(client: Client, id: string): Promise<DashboardData> {
  const [metrics, panels] = await Promise.all([
    Promise.all([
      metric("Active applications", "Submitted, reviewing or shortlisted", client.from("applications").select("id", countOptions).eq("talent_id", id).in("status", ["submitted", "reviewing", "shortlisted"])),
      metric("Saved jobs", "Job bookmarks in your account", client.from("saved_items").select("entity_id", countOptions).eq("user_id", id).eq("entity_type", "job")),
      connections(client, id),
      metric("Active resumes", "Stored resume records · not verification", client.from("documents").select("id", countOptions).eq("owner_id", id).eq("kind", "resume").eq("status", "active")),
    ]),
    Promise.all([
      panel({ id: "resumes", title: "Resume records", description: "Your six latest private resume records. Manage them in My resumes.", empty: "No resume record yet. Upload a private PDF from My resumes.", columns: ["Document", "Updated"] },
        client.from("documents").select("id,status,updated_at,size_bytes").eq("owner_id", id).eq("kind", "resume").order("updated_at", { ascending: false }).order("id").limit(LIMIT),
        row => ({ id: row.id, cells: [`Resume ${row.id.slice(0, 8)} · ${Math.ceil(row.size_bytes / 1024)} KB`, date(row.updated_at)], status: row.status })),
      jobMatches(client, id),
      savedOpportunities(client, id),
      panel({ id: "applications", title: "Recent job applications", description: "Your six most recently updated applications.", empty: "No job applications yet. Your submitted applications will appear here.", columns: ["Role", "Applied"] },
        client.from("applications").select("id,status,created_at,jobs(title)").eq("talent_id", id).order("updated_at", { ascending: false }).order("id").limit(LIMIT),
        row => ({ id: row.id, cells: [row.jobs?.title ?? "Job no longer available", date(row.created_at)], status: row.status })),
      activity(client, id),
    ]),
  ]);
  return { metrics, panels };
}

export async function getDashboard(requestedRole: string) {
  if (!AUTH_ROLES.includes(requestedRole as DashboardRole)) notFound();
  const client = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError && authError.status && authError.status >= 500) throw new Error("Unable to verify your session.");
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(`/dashboard/${requestedRole}`)}`);
  const { data: profile, error } = await client.from("profiles").select("name,role,onboarding_status,avatar_path,bio,location").eq("user_id", user.id).maybeSingle();
  if (error) throw new Error("Unable to load your workspace profile.");
  if (!profile || profile.onboarding_status !== "complete" || profile.role !== requestedRole) redirect(destination(profile));
  const role = requestedRole as DashboardRole;
  const now = new Date().toISOString();
  const data = await ({ founder, investor, mentor, talent }[role])(client, user.id, now);
  if (role === "talent") {
    const { data: details, error: detailsError } = await client.from("talent_profiles").select("skills,experience_years").eq("user_id", user.id).maybeSingle();
    const completed = [profile.name.trim(), profile.bio?.trim(), profile.location?.trim(), profile.avatar_path, details?.skills?.length, details?.experience_years !== null && details?.experience_years !== undefined].filter(Boolean).length;
    data.profileOverview = { title: "Professional profile", detail: detailsError ? "Profile details are temporarily unavailable." : details?.skills?.length ? `Skills: ${details.skills.join(", ")}` : "Add your skills and experience in Account settings to improve job matches.", completion: detailsError ? null : Math.round(completed / 6 * 100) };
  } else if (role === "mentor") {
    const { data: details, error: detailsError } = await client.from("mentor_profiles").select("headline,expertise").eq("user_id", user.id).maybeSingle();
    data.profileOverview = { title: "Mentor profile", detail: detailsError ? "Profile details are temporarily unavailable." : details?.headline || (details?.expertise?.length ? `Expertise: ${details.expertise.join(", ")}` : "Add your headline and expertise in Account settings.") };
  }
  const avatarUrl = profile.avatar_path?.startsWith(`${user.id}/`) ? client.storage.from("avatars").getPublicUrl(profile.avatar_path).data.publicUrl : null;
  return { role, profile, avatarUrl, data };
}
