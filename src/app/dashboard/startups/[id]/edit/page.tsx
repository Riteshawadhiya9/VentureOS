import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { StartupForm } from "@/components/startups/startup-form";
import { founderContext, logoUrl } from "@/lib/startups/server";
import { updateStartup, setStartupStatus, saveLogo } from "../../actions";
export default async function EditStartup({params}:{params:Promise<{id:string}>}) {
  const {id} = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const {client,user,profile,avatarUrl} = await founderContext();
  const {data:startup,error} = await client.from("startups").select("*").eq("id",id).eq("owner_id",user.id).single();
  if (error || !startup) notFound();
  const signed = await logoUrl(client,startup.logo_path);
  return <DashboardShell role="founder" name={profile.name} avatarUrl={avatarUrl}><StartupForm startup={startup} logoUrl={signed} action={updateStartup.bind(null,id)} logoAction={saveLogo.bind(null,id)} statusAction={setStartupStatus.bind(null,id,startup.status === "published" || startup.status === "archived" ? "draft" : "published")} archiveAction={setStartupStatus.bind(null,id,"archived")}/></DashboardShell>;
}
