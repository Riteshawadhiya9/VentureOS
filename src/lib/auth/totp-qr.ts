import qrcode from "qrcode-generator";

// Auth returns a Base32 TOTP key. Keep it in memory only during enrollment.
export function totpSetupKey(value: string): string | null {
  return /^[A-Z2-7]{16,128}={0,6}$/.test(value) ? value : null;
}

// Render an integer module grid with an explicit four-module white quiet zone.
// The URI is encoded locally and is never sent to a QR service.
export function totpQrImage(uri: string, key: string): string | null {
  if (!totpSetupKey(key) || uri.length > 2048) return null;
  try {
    const parsed = new URL(uri);
    if (parsed.protocol !== "otpauth:" || parsed.hostname !== "totp" || !parsed.pathname ||
        parsed.username || parsed.password || parsed.hash || parsed.searchParams.getAll("secret").length !== 1 ||
        parsed.searchParams.get("secret") !== key) return null;
    const qr = qrcode(0, "M");
    qr.addData(parsed.href, "Byte");
    qr.make();
    const count = qr.getModuleCount(), size = count + 8;
    let path = "";
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count;) {
        if (!qr.isDark(row, col)) { col++; continue; }
        const start = col;
        while (col < count && qr.isDark(row, col)) col++;
        const length = col - start;
        path += `M${start + 4} ${row + 4}h${length}v1h-${length}z`;
      }
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  } catch { return null; }
}
