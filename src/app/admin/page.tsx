import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export default async function Page() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/sign-in");
  const { data: profile } = await client.from("profiles").select("role").eq("user_id",user.id).maybeSingle();
  if (profile?.role !== "admin") redirect("/startups");
  return <main className="mx-auto min-h-screen max-w-4xl px-6 py-16"><h1 className="font-headline text-4xl">Admin workspace</h1><p className="mt-4 text-on-surface-variant">Your admin access is verified. Moderation tools will arrive in a later phase.</p><form method="post" action="/auth/sign-out" className="mt-8"><button className="rounded border border-outline px-5 py-3">Sign out</button></form></main>;
}
