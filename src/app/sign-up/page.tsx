import { AuthShell } from "@/components/auth/auth-shell";
import { AuthForm } from "@/components/auth/auth-form";
export default function Page() { return <AuthShell title="Create your account" description="Join founders, backers, mentors and builders shaping what's next."><AuthForm mode="sign-up" /></AuthShell>; }
