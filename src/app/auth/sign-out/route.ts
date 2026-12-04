import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export async function POST(request: NextRequest) {
  const origin = new URL(request.url).origin;
  const client = await createSupabaseServerClient();
  await client.auth.signOut();
  return NextResponse.redirect(new URL("/sign-in", origin), { status: 303 });
}
