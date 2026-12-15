import Link from "next/link";
import { redirect } from "next/navigation";
import { FundingAdminForm, FundingAdminStatus } from "@/components/funding/admin-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasAdminAccess } from "@/lib/auth/admin";

export const dynamic = "force-dynamic";

export default async function AdminFundingPage() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/sign-in?next=%2Fadmin%2Ffunding");
  const { data: profile } = await client.from("profiles").select("role").eq("user_id", user.id).maybeSingle();
  if (profile?.role !== "admin") redirect("/funding");
  if (!await hasAdminAccess(client)) redirect("/mfa");
  const { data, error, count } = await client.from("funding_opportunities").select("id,title,source_url,eligibility,source_version,deadline,status,updated_at", { count: "exact" }).order("updated_at", { ascending: false }).limit(100);
  return <main className="min-h-screen bg-surface px-4 py-8 font-body text-on-surface md:px-6 lg:px-8"><div className="mx-auto max-w-[1200px] space-y-8">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><Link href="/admin" className="text-sm text-on-primary-container underline">← Admin console</Link><h1 className="mt-3 font-headline text-3xl">Funding opportunities</h1><p className="mt-2 text-sm text-on-surface-variant">Curate sourced programs. Only published records appear in the public directory.</p></div><Link href="/funding" className="rounded border border-outline px-4 py-2 text-sm hover:border-primary">View public directory</Link></header>
    <section className="rounded-xl border border-outline bg-surface-container p-5 md:p-6"><h2 className="mb-5 font-headline text-xl">Create a draft</h2><FundingAdminForm/></section>
    <section className="space-y-4"><div className="flex items-center justify-between"><h2 className="font-headline text-xl">Existing programs</h2><span className="font-mono text-xs text-on-surface-variant">{error ? "Unavailable" : `${count ?? 0} total · latest 100 shown`}</span></div>{error ? <p role="alert" className="rounded-xl border border-outline bg-surface-container p-6 text-error">Funding records could not be loaded. Refresh to retry.</p> : !data?.length ? <p className="rounded-xl border border-dashed border-outline bg-surface-container p-6 text-on-surface-variant">No funding programs yet. Create the first draft above.</p> : data.map(item => <article key={item.id} className="rounded-xl border border-outline bg-surface-container p-5 md:p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs uppercase tracking-wide text-accent">{item.status}</p><h3 className="mt-1 font-headline text-lg">{item.title}</h3><p className="mt-1 break-all text-xs text-on-surface-variant">{item.source_url}</p></div><FundingAdminStatus id={item.id} status={item.status}/></div><details className="mt-5 border-t border-outline pt-4"><summary className="cursor-pointer text-sm text-on-primary-container focus-visible:ring-2 focus-visible:ring-primary">Edit program details</summary><div className="mt-5"><FundingAdminForm opportunity={item}/></div></details></article>)}</section>
  </div></main>;
}
