import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import CopilotChat, { type ChatMessage, type Conversation } from "@/components/copilot/chat";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function CopilotPage({ searchParams }: { searchParams: Promise<{ conversation?: string }> }) {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at) redirect("/sign-in?next=%2Fcopilot");
  const { data: profile, error: profileError } = await client.from("profiles").select("onboarding_status").eq("user_id", user.id).maybeSingle();
  if (profileError || profile?.onboarding_status !== "complete") redirect("/onboarding/profile");

  const query = await searchParams;
  const requested = query.conversation && UUID.test(query.conversation) ? query.conversation : null;
  const { data: rows, error, count } = await client.from("copilot_conversations").select("id,title,updated_at", { count: "exact" })
    .order("updated_at", { ascending: false }).order("id", { ascending: false }).limit(21);
  const list = (rows ?? []).slice(0, 20) as Conversation[];
  let selected = list.find(item => item.id === requested) ?? null;
  if (requested && !selected) {
    const { data: requestedConversation } = await client.from("copilot_conversations").select("id,title,updated_at").eq("id", requested).maybeSingle();
    selected = (requestedConversation as Conversation | null) ?? null;
  }
  selected ??= list[0] ?? null;
  let messages: ChatMessage[] = [];
  let historyHasMore = false;
  let conversationError = !!error;
  if (selected) {
    const { data: messageRows, error: messageError } = await client.from("copilot_messages").select("id,role,content,citations,created_at")
      .eq("conversation_id", selected.id).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(41);
    conversationError ||= !!messageError;
    historyHasMore = (messageRows ?? []).length > 40;
    messages = ((messageRows ?? []).slice(0, 40).reverse() as ChatMessage[]);
  }

  return <main className="min-h-[100dvh] bg-surface px-3 py-4 font-body text-on-surface sm:px-5 sm:py-6 lg:px-8">
    <div className="mx-auto max-w-[1440px]">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-outline pb-4">
        <div><Link href="/dashboard" className="text-sm text-on-primary-container hover:underline">← Dashboard</Link><h1 className="mt-2 font-headline text-2xl font-semibold sm:text-3xl">Venture Copilot</h1><p className="mt-1 text-sm text-on-surface-variant">Answers grounded in approved VentureOS sources.</p></div>
        <span className="rounded-full border border-outline px-3 py-1 text-xs text-on-surface-variant">Evidence first · not financial or legal advice</span>
      </header>
      {conversationError && <p role="status" className="mb-4 rounded-lg border border-accent/40 bg-surface-container p-3 text-sm text-on-surface-variant">Conversation storage is not available yet. The Phase 16 database migration is local and has not been applied.</p>}
      <CopilotChat key={selected?.id ?? "empty"} initialConversations={list} selectedConversation={selected} initialMessages={messages} conversationHasMore={(rows ?? []).length > 20} historyHasMore={historyHasMore} totalConversations={count ?? 0}/>
    </div>
  </main>;
}
