import { isBlockedImageHost } from '@docengine/engine';

/**
 * Server-side check for an image URL that this process would fetch.
 * Hostname literals are rejected when they are not public. Other names are
 * resolved and rejected when any address is loopback, private, or link-local.
 */

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export { MAX_IMAGE_BYTES };

type HostLookup = (hostname: string) => Promise<string[]>;

let hostLookupForTests: HostLookup | null = null;

export function setImageHostLookupForTests(lookup: HostLookup | null): void {
  hostLookupForTests = lookup;
}

function nodeLookup(): HostLookup | null {
  const proc = (globalThis as { process?: { getBuiltinModule?: (name: string) => { lookup?: Function } } })
    .process;
  const getBuiltin = proc?.getBuiltinModule;
  if (typeof getBuiltin !== 'function') return null;
  try {
    const dns = getBuiltin.call(proc, 'node:dns/promises');
    const lookup = dns?.lookup;
    if (typeof lookup !== 'function') return null;
    return async (hostname: string) => {
      const records = (await lookup(hostname, { all: true, verbatim: true })) as Array<{ address: string }>;
      return records.map((record) => record.address);
    };
  } catch {
    return null;
  }
}

async function resolveAddresses(hostname: string): Promise<string[]> {
  const lookup = hostLookupForTests ?? nodeLookup();
  if (!lookup) throw new Error('Image host cannot be verified');
  try {
    return await lookup(hostname);
  } catch {
    throw new Error('Image host is not allowed');
  }
}

function isIpLiteral(hostname: string): boolean {
  return hostname.includes(':') || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname);
}

/** Throws when a server-side fetch of this https URL would be unsafe. */
export async function assertSafeHttpsImageUrl(raw: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('Image URL is not allowed');
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    throw new Error('Image URL is not allowed');
  }
  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  if (!host || isBlockedImageHost(host)) throw new Error('Image host is not allowed');
  if (isIpLiteral(host)) return parsed;

  const addresses = await resolveAddresses(host);
  if (!addresses.length || addresses.some((address) => isBlockedImageHost(address))) {
    throw new Error('Image host is not allowed');
  }
  return parsed;
}
