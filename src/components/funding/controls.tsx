"use client";

import { useRef, useState, type FormEvent } from "react";
import { setFundingTrackingStatus, toggleFundingSave, type FundingResult } from "@/app/funding/actions";
import type { FundingStatus } from "@/lib/funding/validation";

const initial: FundingResult = { ok: false, message: "" };
const fallback = "The funding action could not be completed. Try again.";

export function FundingControls({ id, saved, status }: { id: string; saved: boolean; status: FundingStatus | null }) {
  const busyRef = useRef(false);
  const [busy, setBusy] = useState<"save" | "track" | null>(null);
  const [isSaved, setIsSaved] = useState(saved);
  const [current, setCurrent] = useState<FundingStatus>(status ?? "saved");
  const [selected, setSelected] = useState<FundingStatus>(status ?? "saved");
  const [result, setResult] = useState<FundingResult>(initial);

  async function toggleSave() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy("save");
    try {
      const next = await toggleFundingSave(id, initial);
      setResult(next);
      if (next.ok) {
        setIsSaved(Boolean(next.saved));
        setCurrent(next.status ?? "saved");
        setSelected(next.status ?? "saved");
      }
    } catch {
      setResult({ ok: false, message: fallback });
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }

  async function updateStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy("track");
    try {
      const form = new FormData();
      form.set("status", selected);
      const next = await setFundingTrackingStatus(id, initial, form);
      setResult(next);
      if (next.ok && next.status) {
        setCurrent(next.status);
        setSelected(next.status);
      } else {
        setSelected(current);
      }
    } catch {
      setSelected(current);
      setResult({ ok: false, message: fallback });
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }

  return <div className="grid gap-3">
    <button type="button" onClick={() => void toggleSave()} disabled={busy !== null} className="rounded border border-outline bg-primary-container px-4 py-2.5 text-sm font-medium text-on-primary-container hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60">{busy === "save" ? "Updating…" : isSaved ? "Unsave opportunity" : "Save opportunity"}</button>
    {isSaved && <form onSubmit={event => void updateStatus(event)} className="flex flex-wrap items-end gap-2">
      <label className="grid gap-1 text-xs text-on-surface-variant">Your personal status
        <select name="status" value={selected} onChange={event => setSelected(event.target.value as FundingStatus)} disabled={busy !== null} className="min-h-10 rounded border border-outline bg-surface-container-low px-3 text-sm text-on-surface focus-visible:ring-2 focus-visible:ring-primary">
          <option value="saved">Saved</option><option value="planning">Planning</option><option value="applied">Applied externally</option><option value="closed">Closed</option>
        </select>
      </label>
      <button type="submit" disabled={busy !== null} className="min-h-10 rounded border border-outline px-3 text-sm hover:border-primary focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60">{busy === "track" ? "Updating…" : "Update status"}</button>
    </form>}
    {result.message && <p role={result.ok ? "status" : "alert"} className={`text-sm ${result.ok ? "text-on-primary-container" : "text-error"}`}>{result.message}</p>}
  </div>;
}
