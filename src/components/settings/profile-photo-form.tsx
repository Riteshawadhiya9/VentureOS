"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { saveAvatar, useGoogleAvatar } from "@/app/settings/actions";
import { ProfileAvatar } from "@/components/profile/profile-avatar";
import { initialResult, type Result } from "@/lib/profile/validation";

async function preparePhoto(file: File): Promise<File> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || !file.size || file.size > 10 * 1024 * 1024)
    throw new Error("Choose a PNG, JPEG or WebP image up to 10 MB.");
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file);
    try {
      const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (context) {
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", 0.85));
        if (blob && ["image/webp", "image/png"].includes(blob.type) && blob.size <= 1024 * 1024)
          return new File([blob], blob.type === "image/webp" ? "photo.webp" : "photo.png", { type: blob.type });
      }
    } finally { bitmap.close(); }
  }
  if (file.size > 1024 * 1024) throw new Error("The image could not be compressed below 1 MB.");
  return file;
}

export function ProfilePhotoForm({ name, url, canUseGoogle }: { name: string; url: string | null; canUseGoogle: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<Result>(initialResult);
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  async function perform(work: () => Promise<Result>) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    try {
      const next = await work();
      setResult(next);
      if (next.ok) {
        if (input.current) input.current.value = "";
        setPreview(null);
        router.refresh();
      }
    } catch { setResult({ ok: false, message: "Photo could not be processed. Try a different image." }); }
    finally { busy.current = false; setPending(false); }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const remove = submitter?.name === "remove";
    void perform(async () => {
      const data = new FormData();
      if (remove) data.set("remove", "true");
      else {
        const file = input.current?.files?.[0];
        if (!file) return { ok: false, message: "Choose a photo first." };
        data.set("avatar", await preparePhoto(file));
      }
      return saveAvatar(initialResult, data);
    });
  }
  return <form onSubmit={submit} className="space-y-3 border-b border-outline pb-6">
    <fieldset disabled={pending} className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <ProfileAvatar name={name} url={preview || url} large />
      <div className="min-w-0 space-y-3">
        <label className="block text-sm">Profile photograph<input ref={input} name="avatar" type="file" accept="image/png,image/jpeg,image/webp" onChange={event => {
          const file = event.target.files?.[0];
          setPreview(file && ["image/png", "image/jpeg", "image/webp"].includes(file.type) && file.size <= 10 * 1024 * 1024 ? URL.createObjectURL(file) : null);
          setResult(initialResult);
        }} className="mt-2 block w-full text-sm"/></label>
        <p className="text-xs text-on-surface-variant">PNG, JPEG or WebP. Photos are public. Images are resized where supported.</p>
        <div className="flex flex-wrap gap-3">
          <button className="rounded bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary">{pending ? "Saving…" : "Change photo"}</button>
          <button name="remove" value="true" className="px-3 text-sm text-on-surface-variant" disabled={!url}>Remove</button>
          {canUseGoogle && <button type="button" className="px-3 text-sm text-on-surface-variant underline" onClick={() => void perform(useGoogleAvatar)}>Use Google photo</button>}
        </div>
      </div>
    </fieldset>
    {result.message && <p role={result.ok ? "status" : "alert"} className={`text-sm ${result.ok ? "text-on-primary-container" : "text-error"}`}>{result.message}</p>}
  </form>;
}
