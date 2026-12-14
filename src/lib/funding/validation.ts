export const fundingStatuses = ["saved", "planning", "applied", "closed"] as const;
export type FundingStatus = typeof fundingStatuses[number];

export function officialFundingUrl(value: string): string {
  const input = value.trim();
  if (input.length > 2048 || /[\s\u0000-\u001f\u007f]/u.test(input)) throw new Error("Enter a valid official HTTPS URL.");
  let url: URL;
  try { url = new URL(input); } catch { throw new Error("Enter a valid official HTTPS URL."); }
  const labels = url.hostname.split(".");
  if (url.protocol !== "https:" || url.username || url.password || url.port || labels.length < 2 ||
      labels.some(label => !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label)) ||
      !/^[a-z]{2,}$/i.test(labels.at(-1) ?? "")) throw new Error("Enter a valid official HTTPS URL.");
  return url.toString();
}

export function fundingFields(form: FormData) {
  const title = String(form.get("title") ?? "").trim();
  const eligibility = String(form.get("eligibility") ?? "").trim();
  const source_version = String(form.get("source_version") ?? "").trim();
  const source_url = officialFundingUrl(String(form.get("source_url") ?? ""));
  const day = String(form.get("deadline") ?? "").trim();
  if (title.length < 3 || title.length > 160 || eligibility.length < 10 || eligibility.length > 5000 ||
      source_version.length < 3 || source_version.length > 240) throw new Error("Add a title, eligibility summary, and official source reference within the field limits.");
  if (day) {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T00:00:00.000Z`) : null;
    if (!date || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) throw new Error("Choose a valid deadline date.");
  }
  return { title, eligibility, source_version, source_url, deadline: day ? `${day}T23:59:59.000Z` : null };
}

export function fundingQuery(raw: Record<string, string | string[] | undefined>) {
  const first = (value: string | string[] | undefined) => typeof value === "string" ? value : "";
  const q = first(raw.q).trim().slice(0, 80).replace(/[^\p{L}\p{N} -]/gu, "").replace(/ +/g, " ").trim();
  const deadline = ["all", "open", "undated"].includes(first(raw.deadline)) ? first(raw.deadline) : "all";
  const sort = ["newest", "deadline", "title"].includes(first(raw.sort)) ? first(raw.sort) : "newest";
  const page = Math.min(1000, Math.max(1, Number.parseInt(first(raw.page) || "1", 10) || 1));
  return { q, deadline, sort, page };
}
