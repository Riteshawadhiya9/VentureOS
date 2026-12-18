import "server-only";

export const MAX_PDF_BYTES = 10 * 1024 * 1024;
export const MAX_PDF_PAGES = 100;
export const MAX_PDF_TEXT_CHARS = 1_000_000;
const CHUNK_CHARS = 3200;
const OVERLAP_CHARS = 400;

export type PageText = { pageNumber: number; text: string };
export type TextChunk = { pageNumber: number; chunkIndex: number; startOffset: number; endOffset: number; content: string };

export function validatePdfBytes(bytes: Uint8Array): void {
  if (bytes.byteLength < 8 || bytes.byteLength > MAX_PDF_BYTES) throw new Error("PDF size is outside the allowed limit.");
  if (String.fromCharCode(...bytes.subarray(0, 5)) !== "%PDF-") throw new Error("The file is not a valid PDF.");
}

export function chunkPdfPages(pages: PageText[]): TextChunk[] {
  const chunks: TextChunk[] = [];
  let total = 0;
  let chunkIndex = 0;
  for (const page of pages) {
    const text = page.text.replace(/\s+/g, " ").trim();
    total += text.length;
    if (total > MAX_PDF_TEXT_CHARS) throw new Error("Extracted PDF text exceeds the allowed limit.");
    if (!text) continue;
    let start = 0;
    while (start < text.length) {
      let end = Math.min(text.length, start + CHUNK_CHARS);
      if (end < text.length) {
        const boundary = text.lastIndexOf(" ", end);
        if (boundary > start + Math.floor(CHUNK_CHARS * 0.7)) end = boundary;
      }
      const content = text.slice(start, end).trim();
      if (content) chunks.push({ pageNumber: page.pageNumber, chunkIndex: chunkIndex++, startOffset: start, endOffset: end, content });
      if (end >= text.length) break;
      start = Math.max(start + 1, end - OVERLAP_CHARS);
      if (chunks.length > 300) throw new Error("PDF produces too many text chunks.");
    }
  }
  return chunks;
}

export async function extractPdfPages(bytes: Uint8Array): Promise<PageText[]> {
  validatePdfBytes(bytes);
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes), enableXfa: false, useSystemFonts: false, stopAtErrors: true });
  const document = await task.promise;
  try {
    if (document.numPages < 1 || document.numPages > MAX_PDF_PAGES) throw new Error("PDF page count is outside the allowed limit.");
    const pages: PageText[] = [];
    let total = 0;
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
      const page = await document.getPage(pageNumber);
      const text = (await page.getTextContent({ includeMarkedContent: false })).items
        .map(item => "str" in item && typeof item.str === "string" ? item.str : "").filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
      total += text.length;
      if (total > MAX_PDF_TEXT_CHARS) throw new Error("Extracted PDF text exceeds the allowed limit.");
      pages.push({ pageNumber, text });
      page.cleanup();
    }
    if (!pages.some(page => page.text)) throw new Error("No selectable text was found in this PDF.");
    return pages;
  } finally {
    await task.destroy();
  }
}

export async function fetchApprovedPdf(urlValue: string, allowedHosts: string[], fetcher: typeof fetch = fetch): Promise<Uint8Array> {
  let url: URL;
  try { url = new URL(urlValue); } catch { throw new Error("PDF source URL is invalid."); }
  const hosts = allowedHosts.map(host => host.trim().toLowerCase()).filter(Boolean);
  if (url.protocol !== "https:" || url.username || url.password || url.port || !hosts.includes(url.hostname.toLowerCase())) {
    throw new Error("PDF source host is not approved.");
  }
  const response = await fetcher(url, { method: "GET", redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(10000), headers: { Accept: "application/pdf" } });
  if (response.status >= 300 && response.status < 400) throw new Error("Redirecting PDF sources are not accepted.");
  if (!response.ok || !/application\/pdf(?:\s*;|$)/i.test(response.headers.get("content-type") ?? "")) throw new Error("Approved PDF source is unavailable.");
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_PDF_BYTES) throw new Error("PDF size is outside the allowed limit.");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("PDF source returned no data.");
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_PDF_BYTES) { await reader.cancel(); throw new Error("PDF size is outside the allowed limit."); }
      parts.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) { bytes.set(part, offset); offset += part.byteLength; }
  validatePdfBytes(bytes);
  return bytes;
}
