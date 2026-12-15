"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { totpQrImage, totpSetupKey } from "@/lib/auth/totp-qr";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

async function enrollmentLock(work: () => Promise<void>) {
  if (!navigator.locks) throw new Error("Browser lock unavailable");
  await navigator.locks.request("ventureos-totp-enrollment", { ifAvailable: true }, async lock => {
    if (!lock) throw new Error("Enrollment already in progress");
    await work();
  });
}

async function factorStatus() {
  const client = createSupabaseBrowserClient();
  const [factors, level] = await Promise.all([
    client.auth.mfa.listFactors(), client.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  if (factors.error || level.error) throw new Error("Authenticator status unavailable");
  const verified = factors.data.all.filter(f => f.status === "verified");
  const incomplete = factors.data.all.filter(f => f.factor_type === "totp" && f.status === "unverified");
  const conflict = verified.length > 1 || (verified.length === 1 && verified[0].factor_type !== "totp");
  return { verified, incomplete, conflict, assurance: level.data.currentLevel };
}

export function MfaForm({ admin }: { admin: boolean }) {
  const [factor, setFactor] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [setupKey, setSetupKey] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const [assurance, setAssurance] = useState<string | null>(null);
  const [incomplete, setIncomplete] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const running = useRef(false);

  const applyStatus = useCallback((status: Awaited<ReturnType<typeof factorStatus>>) => {
    setFactor(status.conflict ? null : status.verified[0]?.id ?? null);
    setIncomplete(status.incomplete.length > 0);
    setConflict(status.conflict);
    setAssurance(status.assurance);
    setLoaded(true);
  }, []);

  useEffect(() => {
    let mounted = true;
    void factorStatus().then(status => { if (mounted) applyStatus(status); })
      .catch(() => { if (mounted) setMessage("Authenticator status could not be loaded. Reload to retry."); })
      .finally(() => { if (mounted) setBusy(false); });
    return () => { mounted = false; };
  }, [applyStatus]);

  async function enroll(restart: boolean) {
    if (running.current || busy || !loaded) return;
    running.current = true;
    setBusy(true); setMessage("");
    try {
      await enrollmentLock(async () => {
        const client = createSupabaseBrowserClient();
        let status = await factorStatus();
        if (status.verified.length || status.conflict) throw new Error();
        if (status.incomplete.length) {
          // Only restart on explicit request from an AAL1 session. Auth also
          // requires AAL2 to remove a verified factor if its status changes.
          if (!restart || status.assurance !== "aal1") throw new Error();
          for (const item of status.incomplete) {
            const { error } = await client.auth.mfa.unenroll({ factorId: item.id });
            if (error) throw new Error();
          }
          status = await factorStatus();
          if (status.verified.length || status.incomplete.length || status.conflict) throw new Error();
        }
        const { data, error } = await client.auth.mfa.enroll({ factorType: "totp" });
        if (error || !data) throw new Error();
        const key = totpSetupKey(data.totp.secret);
        if (!key) throw new Error();
        const image = totpQrImage(data.totp.uri, key);
        setFactor(data.id); setQr(image); setSetupKey(key); setManual(!image);
        setShowKey(false); setCopyStatus(""); setIncomplete(false);
      });
    } catch {
      setQr(null); setSetupKey(null); setManual(false); setShowKey(false); setCopyStatus("");
      try { applyStatus(await factorStatus()); } catch { setLoaded(false); }
      setMessage("Enrollment could not be started. Check the current setup and retry in a secure browser, or contact the operator.");
    } finally { running.current = false; setBusy(false); }
  }
  async function copySetupKey() {
    if (!setupKey) return;
    try {
      await navigator.clipboard.writeText(setupKey);
      setCopyStatus("Setup key copied.");
    } catch { setCopyStatus("Copy unavailable. Show the key to enter it manually."); }
  }
  async function verify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (running.current || busy || !factor || !/^\d{6}$/.test(code)) return;
    running.current = true;
    setBusy(true); setMessage("");
    try {
      const { error } = await createSupabaseBrowserClient().auth.mfa.challengeAndVerify({ factorId: factor, code });
      if (error) throw new Error();
      setQr(null); setSetupKey(null); setManual(false); setShowKey(false); setCopyStatus(""); setCode("");
      window.location.assign(admin ? "/mfa" : "/settings");
    } catch { setMessage("Verification failed. Check the current code and retry."); }
    finally { running.current = false; setBusy(false); }
  }
  const button = "rounded bg-primary px-4 py-2 font-semibold text-on-primary disabled:opacity-50";
  return <div className="space-y-4">
    {message && <p role="alert" className="text-error">{message}</p>}
    {conflict ? <p role="alert">Authenticator factors need operator review. Contact the operator before continuing.</p> :
      admin && assurance === "aal2" && factor && !setupKey ? <p role="status">Your session has MFA. An operator must activate the verified factor for Admin access.</p> :
      factor ? <form onSubmit={verify} className="space-y-4">
        {qr && <div className="w-[352px] max-w-full bg-white p-8 sm:p-10" style={{ colorScheme: "light", forcedColorAdjust: "none" }}>
          {/* Locally generated QR with a four-module white quiet zone. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="Scan with your authenticator app" width={272} height={272} className="block h-auto w-full" />
        </div>}
        {setupKey && <div className="space-y-3">
          <button type="button" className="text-sm text-accent underline" aria-expanded={manual}
            onClick={() => { setManual(!manual); setShowKey(false); setCopyStatus(""); }}>
            {manual ? "Hide manual setup" : "Enter setup key manually"}
          </button>
          {manual && <div className="space-y-2 rounded border border-outline bg-surface-container p-4">
            <p className="text-sm">In your authenticator, choose a time-based key. Keep this key private.</p>
            <label className="block text-sm">TOTP setup key
              <input type={showKey ? "text" : "password"} value={setupKey} readOnly autoComplete="off" spellCheck={false}
                className="mt-1 block w-full rounded border border-outline bg-surface-container-low px-3 py-2 font-mono" />
            </label>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="text-sm text-accent underline" onClick={() => setShowKey(!showKey)}>{showKey ? "Hide key" : "Show key"}</button>
              <button type="button" className="text-sm text-accent underline" onClick={() => void copySetupKey()}>Copy setup key</button>
            </div>
            {copyStatus && <p role="status" className="text-sm">{copyStatus}</p>}
          </div>}
        </div>}
        <label className="block">Authenticator code
          <input className="mt-2 block w-full rounded border border-outline bg-surface-container px-3 py-2"
            inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}
            value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} required />
        </label>
        <button className={button} disabled={busy}>Verify code</button>
      </form> : incomplete ? <div className="space-y-3">
        <p role="status">An incomplete TOTP setup exists. Restarting removes only incomplete TOTP factors.</p>
        <button type="button" className={button} disabled={busy || !loaded} onClick={() => void enroll(true)}>Restart incomplete setup</button>
      </div> : <button type="button" className={button} disabled={busy || !loaded} onClick={() => void enroll(false)}>Set up authenticator</button>}
    <p><Link className="underline" href="/settings">Account settings</Link></p>
  </div>;
}
