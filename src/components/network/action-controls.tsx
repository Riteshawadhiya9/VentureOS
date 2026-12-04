"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { changeConnection, toggleInvestmentInterest, toggleStartupSave, type NetworkResult } from "@/app/network-actions";

const initial: NetworkResult = {ok:false,message:""};

export function StartupAction({id,kind,active}:{id:string;kind:"save"|"interest";active:boolean}) {
  const router = useRouter();
  const action = kind === "save" ? toggleStartupSave.bind(null,id) : toggleInvestmentInterest.bind(null,id);
  const [result,submit,pending] = useActionState(action,initial);
  useEffect(() => { if(result.ok) router.refresh(); },[result,router]);
  const selected = result.active ?? active;
  return <form action={submit} className="space-y-2"><button type="submit" disabled={pending} className="rounded border border-outline bg-primary-container px-4 py-2 text-sm font-medium text-on-primary-container hover:border-primary disabled:opacity-60">{pending ? "Saving…" : kind === "save" ? selected ? "Remove from watchlist" : "Save startup" : selected ? "Withdraw interest" : "Express nonbinding interest"}</button>{result.message && <p role="status" className={`text-sm ${result.ok ? "text-on-primary-container" : "text-error"}`}>{result.message}</p>}</form>;
}

export function ConnectionAction({id,decision}:{id:string;decision:"request"|"accept"|"decline"|"cancel"}) {
  const router = useRouter();
  const [result,submit,pending] = useActionState(changeConnection.bind(null,id,decision),initial);
  useEffect(() => { if(result.ok) router.refresh(); },[result,router]);
  const label = {request:"Request connection",accept:"Accept",decline:"Decline",cancel:"Cancel request"}[decision];
  return <form action={submit} className="space-y-2"><button disabled={pending} type="submit" className="rounded border border-outline bg-primary-container px-4 py-2 text-sm font-medium text-on-primary-container hover:border-primary disabled:opacity-60">{pending ? "Updating…" : label}</button>{result.message && <p role="status" className={`text-sm ${result.ok ? "text-on-primary-container" : "text-error"}`}>{result.message}</p>}</form>;
}
