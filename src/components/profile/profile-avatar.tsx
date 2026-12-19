"use client";
import Image from "next/image";
import { useState } from "react";
import { photoInitials } from "@/lib/profile/photo";

export function ProfileAvatar({ name, url, large = false }: { name: string; url: string | null; large?: boolean }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const safe = url && /^(https?:\/\/|blob:)/i.test(url) ? url : null;
  return <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-outline bg-primary-container font-semibold text-on-primary-container ${large ? "h-20 w-20 text-2xl" : "h-9 w-9 text-sm"}`}>
    {safe && failedUrl !== safe ? <Image src={safe} alt="" width={large ? 80 : 36} height={large ? 80 : 36} unoptimized onError={() => setFailedUrl(safe)} className="h-full w-full object-cover" /> : <span aria-hidden="true">{photoInitials(name)}</span>}
  </span>;
}
