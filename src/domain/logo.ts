export interface LocalLogo {
  name: string;
  dataUrl: string;
}
export const MAX_LOGO_BYTES = 1_000_000;
/** Allow only local bitmap encodings, including a signature check. The decoder is checked again before PDF export. */
export function isLocalLogo(value: unknown): value is LocalLogo {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  if (
    Object.keys(v).some((k) => !["name", "dataUrl"].includes(k)) ||
    typeof v.name !== "string" ||
    v.name.length > 180 ||
    typeof v.dataUrl !== "string" ||
    v.dataUrl.length > Math.ceil((MAX_LOGO_BYTES * 4) / 3) + 100
  )
    return false;
  const match = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(
    v.dataUrl,
  );
  if (!match?.[1] || match[1].length % 4 !== 0) return false;
  try {
    const bytes = atob(match[1]);
    if (
      bytes.length > MAX_LOGO_BYTES ||
      bytes.length < 33 ||
      !bytes.startsWith("\x89PNG\r\n\x1a\n") ||
      bytes.slice(12, 16) !== "IHDR"
    )
      return false;
    const uint = (offset: number) =>
      bytes.charCodeAt(offset) * 16777216 +
      bytes.charCodeAt(offset + 1) * 65536 +
      bytes.charCodeAt(offset + 2) * 256 +
      bytes.charCodeAt(offset + 3);
    return uint(16) > 0 && uint(16) <= 1000 && uint(20) > 0 && uint(20) <= 1000;
  } catch {
    return false;
  }
}
/** Ancho y alto en píxeles de un PNG incrustado (leídos de su cabecera). */
export function pngSize(dataUrl: string): { width: number; height: number } {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1, dataUrl.indexOf(",") + 45);
  const bytes = atob(base64.slice(0, base64.length - (base64.length % 4)));
  const uint = (o: number) =>
    bytes.charCodeAt(o) * 16777216 +
    bytes.charCodeAt(o + 1) * 65536 +
    bytes.charCodeAt(o + 2) * 256 +
    bytes.charCodeAt(o + 3);
  return { width: uint(16) || 1, height: uint(20) || 1 };
}
