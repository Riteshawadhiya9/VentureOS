import { AuthShell } from "@/components/auth/auth-shell";
import { AuthForm } from "@/components/auth/auth-form";
export default function Page() { return <AuthShell title="Choose a new password" description="Use a strong password that you have not used before." back="/sign-in"><AuthForm mode="reset" /></AuthShell>; }
