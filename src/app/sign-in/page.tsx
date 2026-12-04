import { AuthShell } from "@/components/auth/auth-shell";
import { AuthForm } from "@/components/auth/auth-form";
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const params = await searchParams;
  return <AuthShell title="Welcome back" description="Sign in to your VentureOS workspace."><>{params.reset === "success" && <p role="status" className="mb-5 rounded border border-primary/40 p-3 text-sm">Password updated. Sign in with your new password.</p>}<AuthForm mode="sign-in" next={params.next} /></></AuthShell>;
}
