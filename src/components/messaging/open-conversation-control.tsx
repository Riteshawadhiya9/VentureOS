"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { openConversation } from "@/app/messages/actions";
export function OpenConversationControl({ connectionId }: { connectionId: string }) {
  const [pending,setPending]=useState(false); const [error,setError]=useState(""); const router=useRouter();
  async function open(){if(pending)return;setPending(true);setError("");try{const result=await openConversation(connectionId);if(result.ok)router.push(`/messages?conversation=${result.conversationId}`);else setError(result.message);}catch{setError("Conversation could not be opened.");}finally{setPending(false);}}
  return <div><button type="button" disabled={pending} onClick={()=>void open()} className="rounded bg-primary px-3 py-2 text-sm text-on-primary disabled:opacity-60">{pending?"Opening…":"Start conversation"}</button>{error&&<p role="alert" className="mt-1 text-xs text-error">{error}</p>}</div>;
}
