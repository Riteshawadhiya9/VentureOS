import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { StartupForm } from "@/components/startups/startup-form";
import { founderContext } from "@/lib/startups/server";
import { createStartup } from "../actions";
export default async function NewStartup() { const {profile,avatarUrl} = await founderContext(); return <DashboardShell role="founder" name={profile.name} avatarUrl={avatarUrl}><StartupForm action={createStartup}/></DashboardShell>; }
