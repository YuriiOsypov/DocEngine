import { timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

function headerValue(req: IncomingMessage, name: string): string {
  const value = req.headers[name];
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) {
    timingSafeEqual(a, a);
    return false;
  }
  return timingSafeEqual(a, b);
}

function bearerToken(header: string): string | null {
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header);
  return match?.[1] ?? null;
}

function basicPassword(header: string): string | null {
  const match = /^Basic\s+([A-Za-z0-9+/=]+)\s*$/i.exec(header);
  if (!match?.[1]) return null;
  const decoded = Buffer.from(match[1], 'base64').toString('utf8');
  const separator = decoded.indexOf(':');
  if (separator < 0) return null;
  return decoded.slice(separator + 1);
}

/**
 * When `apiKey` is unset, auth is off (loopback default).
 * When set, accept Bearer, X-Api-Key, or HTTP Basic password (Named Credential).
 */
export function isAuthorized(req: IncomingMessage, apiKey: string | null): boolean {
  if (!apiKey) return true;
  const authorization = headerValue(req, 'authorization');
  const candidates = [
    bearerToken(authorization),
    headerValue(req, 'x-api-key').trim() || null,
    basicPassword(authorization),
  ].filter((value): value is string => Boolean(value));
  if (!candidates.length) return false;
  return candidates.some((candidate) => safeEqual(candidate, apiKey));
}
