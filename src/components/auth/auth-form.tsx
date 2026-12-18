"use client";

import { FormEvent, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { safeNext } from "@/lib/auth/routing";
import { signInWithPassword } from "@/app/sign-in/actions";

type Mode = "sign-in" | "sign-up" | "forgot" | "reset" | "verify";
const inputClass = "w-full rounded border border-outline bg-surface-container-low px-4 py-3 text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary";
const buttonClass = "w-full rounded bg-primary px-5 py-3 font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60";

function friendlyError(message: string) {
  if (/invalid login credentials/i.test(message)) return "Email or password is incorrect.";
  if (/email not confirmed/i.test(message)) return "Verify your email before signing in.";
  if (/expired|invalid.*token|otp/i.test(message)) return "This link or code has expired. Request a new email.";
  if (/rate limit|too many/i.test(message)) return "Too many attempts. Please wait and try again.";
  return message || "Something went wrong. Please try again.";
}

export function AuthForm({ mode, next, initialEmail = "" }: { mode: Mode; next?: string; initialEmail?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [otp, setOtp] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const lock = useRef(false);
  const client = createSupabaseBrowserClient();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    setError(""); setMessage("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && mode !== "reset") { setError("Enter a valid email address."); return; }
    if ((mode === "sign-up" || mode === "reset") && (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))) { setError("Use at least 8 characters with a letter and a number."); return; }
    if ((mode === "sign-up" || mode === "reset") && password !== confirm) { setError("Passwords do not match."); return; }
    if (mode === "verify" && !/^\d{6}$/.test(otp)) { setError("Enter the six-digit code from your email."); return; }
    lock.current = true; setBusy(true);
    try {
      if (mode === "sign-up") {
        const { error: authError } = await client.auth.signUp({ email, password, options: { data: { name: name.trim() }, emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding/role` } });
        if (authError) throw authError;
        router.push(`/verify-email?email=${encodeURIComponent(email)}`);
      } else if (mode === "sign-in") {
        const result = await signInWithPassword(email, password);
        if (!result.ok) {
          setError(result.message ?? "Sign-in is temporarily unavailable. Please try again.");
          return;
        }
        router.replace(safeNext(next) || "/auth/continue"); router.refresh();
      } else if (mode === "forgot") {
        const { error: authError } = await client.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth/callback?next=/reset-password&type=recovery` });
        if (authError) throw authError;
        setMessage("If an account exists for that email, a reset link is on its way.");
      } else if (mode === "reset") {
        const { data: { user } } = await client.auth.getUser();
        if (!user) throw new Error("This reset session has expired. Request a new link.");
        const { error: authError } = await client.auth.updateUser({ password });
        if (authError) throw authError;
        await client.auth.signOut();
        router.replace("/sign-in?reset=success"); router.refresh();
      } else {
        const { error: authError } = await client.auth.verifyOtp({ email, token: otp, type: "signup" });
        if (authError) throw authError;
        router.replace("/auth/continue"); router.refresh();
      }
    } catch (e) { setError(friendlyError(e instanceof Error ? e.message : "")); }
    finally { lock.current = false; setBusy(false); }
  }

  async function resend() {
    if (lock.current) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError("Enter your email address first."); return; }
    lock.current = true; setBusy(true); setError(""); setMessage("");
    try {
      const { error: authError } = await client.auth.resend({ type: "signup", email, options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding/role` } });
      if (authError) throw authError;
      setMessage("If that address is awaiting verification, a new email is on its way.");
    } catch (e) { setError(friendlyError(e instanceof Error ? e.message : "")); }
    finally { lock.current = false; setBusy(false); }
  }

  return <div>
    <form onSubmit={submit} className="flex flex-col gap-4">
      {mode === "sign-up" && <label className="text-sm font-medium">Full name<input className={`${inputClass} mt-2`} autoComplete="name" value={name} onChange={e => setName(e.target.value)} maxLength={160} required placeholder="Your name" /></label>}
      {mode !== "reset" && <label className="text-sm font-medium">Email address<input className={`${inputClass} mt-2`} type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="name@company.com" /></label>}
      {(mode === "sign-in" || mode === "sign-up" || mode === "reset") && <label className="text-sm font-medium">{mode === "reset" ? "New password" : "Password"}<span className="relative mt-2 block"><input className={`${inputClass} pr-20`} type={show ? "text" : "password"} autoComplete={mode === "sign-in" ? "current-password" : "new-password"} value={password} onChange={e => setPassword(e.target.value)} required minLength={mode === "sign-in" ? 1 : 8} placeholder="Enter your password" /><button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 right-3 text-sm text-accent" aria-label={show ? "Hide password" : "Show password"}>{show ? "Hide" : "Show"}</button></span></label>}
      {(mode === "sign-up" || mode === "reset") && <label className="text-sm font-medium">Confirm password<input className={`${inputClass} mt-2`} type={show ? "text" : "password"} autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} required /></label>}
      {mode === "verify" && <label className="text-sm font-medium">Verification code<input className={`${inputClass} mt-2 text-center font-headline text-2xl tracking-[.5em]`} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g,""))} required placeholder="000000" /></label>}
      {mode === "sign-in" && <Link href="/forgot-password" className="self-end text-sm text-accent hover:underline">Forgot password?</Link>}
      {error && <p role="alert" className="rounded border border-red-500/40 bg-red-950/30 p-3 text-sm text-red-200">{error}</p>}
      {message && <p role="status" className="rounded border border-primary/40 bg-primary/10 p-3 text-sm text-on-surface">{message}</p>}
      <button type="submit" disabled={busy} className={buttonClass}>{busy ? "Please wait…" : ({ "sign-in":"Sign in", "sign-up":"Create account", forgot:"Send reset link", reset:"Update password", verify:"Verify email" }[mode])}</button>
      {mode === "verify" && <button type="button" disabled={busy} onClick={resend} className="w-full rounded border border-outline bg-surface-container px-5 py-3 disabled:opacity-60">Resend verification email</button>}
    </form>
    <p className="mt-7 text-center text-sm text-on-surface-variant">{mode === "sign-in" ? <>New to VentureOS? <Link href="/sign-up" className="text-accent hover:underline">Create an account</Link></> : mode === "sign-up" ? <>Already a member? <Link href="/sign-in" className="text-accent hover:underline">Sign in</Link></> : <Link href="/sign-in" className="text-accent hover:underline">Return to sign in</Link>}</p>
  </div>;
}
