"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { founderContext } from "@/lib/startups/server";
import { avatarType, textField, numberField, type Result } from "@/lib/profile/validation";

function fields(form: FormData) {
  const name = textField(form,"name",160,true);
  const tagline = textField(form,"tagline",160);
  const description = textField(form,"description",5000);
  const industry = textField(form,"industry",100);
  const stage = textField(form,"stage",80);
  const location = textField(form,"location",120);
  const website = textField(form,"website",500);
  const team_size = numberField(form,"team_size",100000,true);
  const funding_goal = numberField(form,"funding_goal",99999999999999.99);
  const currency = textField(form,"currency",3,true).toUpperCase();
  if (team_size === 0) throw new Error("Team size must be at least one.");
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error("Choose a three-letter currency.");
  if (website && (!/^https:\/\/[^\s]+$/i.test(website) || !URL.canParse(website))) throw new Error("Website must be a valid HTTPS URL.");
  return { name,tagline:tagline||null,description:description||null,industry:industry||null,stage:stage||null,location:location||null,website:website||null,team_size,funding_goal,currency };
}

function slug(name: string) { return `${name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,60) || "startup"}-${crypto.randomUUID().slice(0,8)}`; }

export async function createStartup(_: Result, form: FormData): Promise<Result> {
  let id: string;
  try {
    const { client,user } = await founderContext();
    const data = fields(form);
    id = crypto.randomUUID();
    const { error } = await client.from("startups").insert({ ...data,id,owner_id:user.id,slug:slug(data.name),status:"draft" });
    if (error) throw new Error("Startup could not be created. Please retry.");
  } catch (error) { return { ok:false,message:error instanceof Error ? error.message : "Unable to create startup." }; }
  revalidatePath("/dashboard/founder");
  redirect(`/dashboard/startups/${id}/edit?created=1`);
}

export async function updateStartup(id: string, _: Result, form: FormData): Promise<Result> {
  try {
    const { client,user } = await founderContext();
    const {data: current} = await client.from("startups").select("status").eq("id",id).eq("owner_id",user.id).single();
    if (!current || current.status === "archived") throw new Error("Restore this startup before editing it.");
    const data = fields(form);
    const { data: rows,error } = await client.from("startups").update(data).eq("id",id).eq("owner_id",user.id).select("id");
    if (error || !rows?.length) throw new Error("Startup could not be saved. Refresh and retry.");
    revalidatePath(`/dashboard/startups/${id}/edit`); revalidatePath("/dashboard/founder"); revalidatePath("/startups", "page");
    return { ok:true,message:"Startup details saved." };
  } catch (error) { return { ok:false,message:error instanceof Error ? error.message : "Unable to save startup." }; }
}

export async function setStartupStatus(id: string, status: "draft"|"published"|"archived", _: Result, _form: FormData): Promise<Result> {
  void _; void _form;
  try {
    const { client,user } = await founderContext();
    const { data: startup } = await client.from("startups").select("name,description,industry,stage,location,status").eq("id",id).eq("owner_id",user.id).single();
    if (!startup || !["draft","published","archived"].includes(startup.status)) throw new Error("This startup cannot be changed.");
    if (startup.status === "archived" && status !== "draft") throw new Error("Restore this startup to a draft first.");
    if (status === "published" && (!startup.name || !startup.description || !startup.industry || !startup.stage || !startup.location)) throw new Error("Add a description, industry, stage, and location before publishing.");
    const { data: rows,error } = await client.from("startups").update({status}).eq("id",id).eq("owner_id",user.id).eq("status",startup.status).select("id");
    if (error || !rows?.length) throw new Error("Status could not be changed. Refresh and retry.");
    revalidatePath(`/dashboard/startups/${id}/edit`); revalidatePath("/dashboard/founder"); revalidatePath("/startups", "page");
    return { ok:true,message:status === "published" ? "Startup published." : status === "archived" ? "Startup archived. You can restore it later." : startup.status === "archived" ? "Startup restored as a draft." : "Startup unpublished." };
  } catch (error) { return { ok:false,message:error instanceof Error ? error.message : "Unable to change status." }; }
}

export async function saveLogo(id: string, _: Result, form: FormData): Promise<Result> {
  try {
    const { client,user } = await founderContext();
    const { data: startup } = await client.from("startups").select("logo_path,status").eq("id",id).eq("owner_id",user.id).single();
    if (!startup || !["draft","published"].includes(startup.status)) throw new Error("Startup not available for editing.");
    const file = form.get("logo");
    if (!(file instanceof File)) throw new Error("Choose a logo image.");
    const type = await avatarType(file);
    const path = `${user.id}/${id}/${crypto.randomUUID()}.${type}`;
    const { error: upload } = await client.storage.from("startup-logos").upload(path,file,{contentType:`image/${type}`,upsert:false});
    if (upload) throw new Error("Logo upload failed. Please retry.");
    let update = client.from("startups").update({logo_path:path}).eq("id",id).eq("owner_id",user.id);
    update = startup.logo_path ? update.eq("logo_path",startup.logo_path) : update.is("logo_path",null);
    const { data: rows,error } = await update.select("id");
    if (error || !rows?.length) { await client.storage.from("startup-logos").remove([path]); throw new Error("Logo could not be saved. Refresh and retry."); }
    if (startup.logo_path?.startsWith(`${user.id}/${id}/`)) await client.storage.from("startup-logos").remove([startup.logo_path]);
    revalidatePath(`/dashboard/startups/${id}/edit`); revalidatePath("/startups", "page");
    return { ok:true,message:"Startup logo updated." };
  } catch (error) { return { ok:false,message:error instanceof Error ? error.message : "Unable to upload logo." }; }
}
