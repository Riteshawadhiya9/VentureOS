import { AuthShell } from "@/components/auth/auth-shell";
import { AuthForm } from "@/components/auth/auth-form";
import { oauthErrorMessage } from "@/lib/auth/google-oauth";
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string; oauth?: string }> }) {
  const params = await searchParams;
  const oauthError = oauthErrorMessage(params.oauth);
  return <AuthShell title="Welcome back" description="Sign in to your VentureOS workspace."><>{oauthError && <p role="alert" className="mb-5 rounded border border-red-500/40 bg-red-950/30 p-3 text-sm text-red-200">{oauthError}</p>}{params.reset === "success" && <p role="status" className="mb-5 rounded border border-primary/40 p-3 text-sm">Password updated. Sign in with your new password.</p>}<AuthForm mode="sign-in" next={params.next} /></></AuthShell>;
}
