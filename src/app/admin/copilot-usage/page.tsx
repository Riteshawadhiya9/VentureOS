import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasAdminAccess } from "@/lib/auth/admin";

type Usage = { principal: string; requests: number; tokens: number; successes: number; failures: number; exhausted: number; cache_hits: number };
type Provider = { provider: string; cooldownUntil: string | null; dailyRequests: number; dailyTokens: number };

export default async function CopilotUsagePage() {
  const client = await createSupabaseServerClient();
  if (!await hasAdminAccess(client)) redirect("/mfa");
  const { data, error } = await client.rpc("copilot_usage_admin");
  if (error || !data || typeof data !== "object" || Array.isArray(data)) {
    return <main className="p-6"><h1>Copilot usage</h1><p role="alert">Usage is currently unavailable.</p></main>;
  }
  const report = data as unknown as { day: string; usage: Usage[]; providers: Provider[] };
  return <main className="mx-auto max-w-4xl space-y-5 p-6 text-on-surface">
    <h1 className="text-2xl font-semibold">Copilot usage · {report.day} UTC</h1>
    <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead><tr>{["Budget", "Requests", "Reserved tokens", "Success", "Failures", "Exhausted", "Cache hits"].map(x => <th className="p-2" key={x}>{x}</th>)}</tr></thead>
      <tbody>{report.usage.map(u => <tr className="border-t border-outline" key={u.principal}>
        {[u.principal, u.requests, u.tokens, u.successes, u.failures, u.exhausted, u.cache_hits].map((v, i) => <td className="p-2" key={i}>{v}</td>)}
      </tr>)}</tbody>
    </table></div>
    <h2 className="text-xl font-semibold">Provider limits and cooldowns</h2>
    {report.providers.map(p => <p key={p.provider}>{p.provider} · {p.dailyRequests} requests / {p.dailyTokens} tokens daily · cooldown {p.cooldownUntil ?? "none"}</p>)}
  </main>;
}
