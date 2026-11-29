/**
 * URLs that may be fetched or assigned to img.src.
 *
 * Allowed by default: `data:`, `blob:` (in-memory, no network), public `https:`,
 * and scheme-less paths such as Salesforce `/sfc/servlet.shepherd/...`.
 * `http:` and other schemes are rejected so a template cannot make the
 * browser request internal or tracking addresses. Loopback, private,
 * link-local, and metadata hosts are rejected on `https:` too.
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

const BLOCKED_HOSTS = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata.goog',
]);

function ipv4ToInt(host: string): number | null {
  const parts = host.split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    if (part.length > 1 && part.startsWith('0')) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = ((value << 8) | octet) >>> 0;
  }
  return value;
}

function inCidr(value: number, base: number, prefix: number): boolean {
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (value & mask) === (base >>> 0 & mask);
}

function isPrivateIPv4(value: number): boolean {
  const ip = (a: number, b: number, c: number, d: number) =>
    ((a << 24) | (b << 16) | (c << 8) | d) >>> 0;
  return (
    inCidr(value, ip(0, 0, 0, 0), 8) ||
    inCidr(value, ip(10, 0, 0, 0), 8) ||
    inCidr(value, ip(100, 64, 0, 0), 10) ||
    inCidr(value, ip(127, 0, 0, 0), 8) ||
    inCidr(value, ip(169, 254, 0, 0), 16) ||
    inCidr(value, ip(172, 16, 0, 0), 12) ||
    inCidr(value, ip(192, 0, 0, 0), 24) ||
    inCidr(value, ip(192, 0, 2, 0), 24) ||
    inCidr(value, ip(192, 168, 0, 0), 16) ||
    inCidr(value, ip(198, 18, 0, 0), 15) ||
    inCidr(value, ip(198, 51, 100, 0), 24) ||
    inCidr(value, ip(203, 0, 113, 0), 24) ||
    inCidr(value, ip(224, 0, 0, 0), 4) ||
    inCidr(value, ip(240, 0, 0, 0), 4) ||
    value === ip(255, 255, 255, 255)
  );
}

function expandIPv6(address: string): number[] | null {
  const pieces = address.toLowerCase().split('::');
  if (pieces.length > 2) return null;
  const parseSide = (side: string): number[] | null => {
    if (!side) return [];
    const groups = side.split(':');
    const out: number[] = [];
    for (const group of groups) {
      if (!/^[0-9a-f]{1,4}$/i.test(group)) return null;
      out.push(Number.parseInt(group, 16));
    }
    return out;
  };
  const left = parseSide(pieces[0] ?? '');
  const right = parseSide(pieces[1] ?? '');
  if (!left || !right) return null;
  if (pieces.length === 1) return left.length === 8 ? left : null;
  const missing = 8 - left.length - right.length;
  if (missing < 1) return null;
  return [...left, ...Array(missing).fill(0), ...right];
}

function isPrivateIPv6(address: string): boolean {
  const lower = address.toLowerCase();
  const mapped = /^(?:::ffff:)?(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(lower);
  if (mapped?.[1]) {
    const v4 = ipv4ToInt(mapped[1]);
    return v4 == null || isPrivateIPv4(v4);
  }
  const full = expandIPv6(lower.includes('.') ? '' : lower);
  if (!full || full.length !== 8) return true;
  const head = full[0] ?? 0;
  const tail = (((full[6] ?? 0) << 16) | (full[7] ?? 0)) >>> 0;
  if (full.every((group) => group === 0)) return true;
  if (full[0] === 0 && full[1] === 0 && full[2] === 0 && full[3] === 0 && full[4] === 0 && full[5] === 0xffff) {
    return isPrivateIPv4(tail);
  }
  if (full.slice(0, 6).every((group) => group === 0)) return isPrivateIPv4(tail);
  if ((head & 0xfe00) === 0xfc00) return true;
  if ((head & 0xffc0) === 0xfe80) return true;
  if ((head & 0xff00) === 0xff00) return true;
  if (head === 0x2001 && full[1] === 0x0db8) return true;
  return false;
}

/** True for loopback, private, link-local, metadata, and non-global hosts. */
export function isBlockedImageHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '').replace(/^\[|\]$/g, '');
  if (!host || host.includes('%')) return true;
  if (BLOCKED_HOSTS.has(host) || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return true;
  }
  if (host.includes(':')) return isPrivateIPv6(host);
  const v4 = ipv4ToInt(host);
  if (v4 != null) return isPrivateIPv4(v4);
  if (/^(?:0x[0-9a-f]+|\d+)$/i.test(host)) return true;
  if (host.split('.').every((label) => /^(?:0x[0-9a-f]+|\d+)$/i.test(label))) return true;
  return false;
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
    if (parsed.protocol !== 'https:' || parsed.hostname.length === 0) return false;
    if (parsed.username || parsed.password) return false;
    return !isBlockedImageHost(parsed.hostname);
  } catch {
    return false;
  }
}
