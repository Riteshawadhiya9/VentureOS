export function googleAvatarUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "lh3.googleusercontent.com" &&
      !url.username && !url.password && !url.port ? url.href : null;
  } catch { return null; }
}

export function ownedAvatarPath(userId: string, path: string | null | undefined) {
  if (!path || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) return null;
  const prefix = `${userId}/`;
  return path.startsWith(prefix) && /^[a-z0-9_-]+\.(png|jpe?g|webp)$/i.test(path.slice(prefix.length)) ? path : null;
}

export function photoInitials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => Array.from(part)[0].toUpperCase()).join("") || "U";
}
