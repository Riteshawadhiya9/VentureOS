import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { DashboardOverview } from "@/components/dashboard/dashboard-overview";
import { getDashboard } from "@/lib/dashboard/data";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ role: string }> }) {
  const { role: requestedRole } = await params;
  const { role, profile, avatarUrl, data } = await getDashboard(requestedRole);
  return <DashboardShell role={role} name={profile.name} avatarUrl={avatarUrl}><DashboardOverview role={role} name={profile.name} data={data} /></DashboardShell>;
}
