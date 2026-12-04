import { AuthShell } from "@/components/auth/auth-shell";
import { AuthForm } from "@/components/auth/auth-form";
export default async function Page({ searchParams }: { searchParams: Promise<{ email?: string; error?: string }> }) {
  const params = await searchParams;
  return <AuthShell title="Verify your email" description="Enter the six-digit code from your email, or follow the secure link we sent." back="/sign-up"><>{params.error && <p role="alert" className="mb-5 rounded border border-red-500/40 p-3 text-sm text-red-200">{params.error === "exchange" ? "We could not finish signing you in from this link. Your email may already be verified; try signing in. If it is still pending, request a new email below." : "Your verification link is invalid or expired. Request a new email below."}</p>}<AuthForm mode="verify" initialEmail={params.email || ""} /></></AuthShell>;
}
