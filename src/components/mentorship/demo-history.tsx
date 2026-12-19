import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DemoControl } from "./demo-control";

export async function DemoHistory({ userId }: { userId: string }) {
  const client = await createSupabaseServerClient();
  const { data, error } = await client.from("demo_bookings").select("id,slot_id,mentor_id,requester_id,status").order("created_at",{ascending:false}).limit(100);
  if (error) return <p role="alert">Demo bookings could not be loaded.</p>;
  return <section className="space-y-4"><h2 className="font-headline text-xl">Free Demo Booking history</h2>
    {!data.length && <p>No demo bookings yet.</p>}
    {data.map(b=><article key={b.id} className="space-y-3 rounded-xl border border-outline bg-surface-container p-5">
      <p>Free Demo Booking · {b.status}</p>
      {b.status==="requested" && b.mentor_id===userId && <><DemoControl id={b.id} action="accept" label="Accept"/><DemoControl id={b.id} action="decline" label="Decline"/></>}
      {["requested","accepted"].includes(b.status) && <DemoControl id={b.id} action="cancel" label="Cancel demo booking"/>}
      {b.status==="accepted" && b.mentor_id===userId && <DemoControl id={b.id} action="complete" label="Mark completed"/>}
    </article>)}
  </section>;
}
