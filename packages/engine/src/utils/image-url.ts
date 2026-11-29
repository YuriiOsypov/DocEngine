/**
 * URLs that may be fetched or assigned to img.src.
 *
 * Allowed by default: `data:`, `blob:` (in-memory, no network), `https:`,
 * and scheme-less paths such as Salesforce `/sfc/servlet.shepherd/...`.
 * `http:` and other schemes are rejected so a template cannot make the
 * browser request internal or tracking addresses.
 * Hosts that need an extra origin call `setImageUrlAllowlist`.
 * `javascript:`, `vbscript:`, and `file:` stay blocked even if that hook matches.
 */

const BLOCKED_SCHEMES = new Set(['javascript', 'vbscript', 'file']);

let imageUrlAllowlist: ((url: string) => boolean) | null = null;

export function setImageUrlAllowlist(allow: ((url: string) => boolean) | null): void {
  imageUrlAllowlist = allow;
}

function schemeOf(url: string): string | null {
  const match = /^([a-z][a-z0-9+.-]*):/i.exec(url);
  return match?.[1] ? match[1].toLowerCase() : null;
}

export function isAllowedImageUrl(url: string): boolean {
  const trimmed = String(url ?? '').trim();
  if (!trimmed || /[\u0000-\u001F\u007F]/.test(trimmed)) return false;
  if (trimmed.startsWith('//')) return false;

  const scheme = schemeOf(trimmed);
  if (scheme && BLOCKED_SCHEMES.has(scheme)) return false;
  if (imageUrlAllowlist?.(trimmed)) return true;
  if (!scheme) return true;

  if (scheme === 'data' || scheme === 'blob') return true;
  if (scheme !== 'https') return false;

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}
