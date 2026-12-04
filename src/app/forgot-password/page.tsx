import { AuthShell } from "@/components/auth/auth-shell";
import { AuthForm } from "@/components/auth/auth-form";
export default function Page() { return <AuthShell title="Reset your password" description="Enter your email and we'll send a secure reset link." back="/sign-in"><AuthForm mode="forgot" /></AuthShell>; }
