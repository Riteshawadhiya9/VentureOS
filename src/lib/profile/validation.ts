export type Result = { ok: boolean; message: string };
export const initialResult: Result = { ok: false, message: "" };
export function textField(data: FormData, key: string, max: number, required = false) {
  const raw = data.get(key);
  if (raw !== null && typeof raw !== "string") throw new Error(`Invalid ${key}.`);
  const value = (raw ?? "").trim();
  if ((required && !value) || value.length > max) throw new Error(`${key}: ${required ? "required, " : ""}maximum ${max} characters.`);
  return value;
}
export function listField(data: FormData, key: string) {
  const values = textField(data, key, 1500).split(",").map(x => x.trim()).filter(Boolean);
  if (values.length > 20 || values.some(x => x.length > 80)) throw new Error(`${key}: use up to 20 comma-separated entries of 80 characters.`);
  return [...new Set(values)];
}
export function numberField(data: FormData, key: string, max: number, integer = false) {
  const raw = textField(data, key, 30);
  if (!raw) return null;
  const value = Number(raw);
  if (!/^\d+(\.\d{1,2})?$/.test(raw) || !Number.isFinite(value) || value < 0 || value > max || (integer && !Number.isInteger(value))) throw new Error(`${key}: enter ${integer ? "a whole number" : "an amount"} between 0 and ${max}.`);
  return value;
}
export async function avatarType(file: File) {
  if (!file.size || file.size > 2 * 1024 * 1024) throw new Error("Choose an image no larger than 2 MB.");
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const png = [137,80,78,71,13,10,26,10].every((v,i) => b[i] === v);
  const jpg = b[0] === 255 && b[1] === 216 && b[2] === 255;
  const webp = String.fromCharCode(...b.slice(0,4)) === "RIFF" && String.fromCharCode(...b.slice(8,12)) === "WEBP";
  const type = png ? "png" : jpg ? "jpeg" : webp ? "webp" : null;
  if (!type || file.type !== `image/${type}`) throw new Error("Image contents must match PNG, JPEG or WebP format.");
  return type;
}
