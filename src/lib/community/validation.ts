export const communityUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export function communityBody(value: string, max: number): string | null {
  const body = value.trim();
  return body.length >= 1 && body.length <= max ? body : null;
}

export function communityReason(value: string): string | null {
  const reason = value.trim();
  return reason.length >= 3 && reason.length <= 1200 ? reason : null;
}

export function communityPage(value: string | string[] | undefined): number {
  const raw = typeof value === "string" ? value : "";
  const page = Number.parseInt(raw, 10);
  return Number.isFinite(page) ? Math.min(1000, Math.max(1, page)) : 1;
}
