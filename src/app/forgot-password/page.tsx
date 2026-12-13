import { AuthShell } from "@/components/auth/auth-shell";
import { AuthForm } from "@/components/auth/auth-form";
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <AuthShell title="Reset your password" description="Enter your email and we'll send a secure reset link." back="/sign-in"><>{error && <p role="alert" className="mb-5 rounded border border-red-500/40 p-3 text-sm text-red-200">The recovery link could not be completed. Request a fresh link and open it in the same browser where you requested it.</p>}<AuthForm mode="forgot" /></></AuthShell>;
}
