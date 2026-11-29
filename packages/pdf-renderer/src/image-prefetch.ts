import { isAllowedImageUrl } from '@docengine/engine';
import { assertSafeHttpsImageUrl, MAX_IMAGE_BYTES } from './safe-image-url.js';

/**
 * Fetch a single image URL and return a base64 data URL.
 * Only data:, blob:, https:, and scheme-less paths pass isAllowedImageUrl.
 * On the server (no window), https fetches also refuse private and metadata
 * hosts, unvalidated redirects, non-image responses, and bodies over 8 MiB.
 * pdf-service does not call this. Browser preview PDF export does.
 */

const FETCH_TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 3;

async function readLimited(response: Response, maxBytes: number): Promise<Uint8Array> {
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) throw new Error('Image is too large');
  if (!response.body) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength > maxBytes) throw new Error('Image is too large');
    return bytes;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) throw new Error('Image is too large');
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

function bytesToDataUrl(bytes: Uint8Array, mime: string): string {
  const type = mime.startsWith('image/') ? mime : 'image/png';
  return `data:${type};base64,${Buffer.from(bytes).toString('base64')}`;
}

async function fetchImageOnServer(start: string): Promise<string> {
  let current = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const target = await assertSafeHttpsImageUrl(current);
    const response = await fetch(target, {
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      await response.body?.cancel().catch(() => undefined);
      if (!location || hop === MAX_REDIRECTS) throw new Error('Image redirect is not allowed');
      current = new URL(location, target).href;
      continue;
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const mime = (response.headers.get('content-type') || '').split(';')[0]?.trim().toLowerCase() ?? '';
    if (mime && mime !== 'application/octet-stream' && !mime.startsWith('image/')) {
      await response.body?.cancel().catch(() => undefined);
      throw new Error('Image response type is not allowed');
    }
    const bytes = await readLimited(response, MAX_IMAGE_BYTES);
    return bytesToDataUrl(bytes, mime);
  }
  throw new Error('Image redirect is not allowed');
}

async function fetchImageAsDataUrl(url: string): Promise<string> {
  const trimmed = url.trim();
  if (!trimmed) throw new Error('No URL');
  if (!isAllowedImageUrl(trimmed)) throw new Error('Image URL scheme is not allowed');
  if (trimmed.toLowerCase().startsWith('data:')) return trimmed;

  if (typeof window === 'undefined') return fetchImageOnServer(trimmed);

  const response = await fetch(trimmed);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  if (typeof FileReader === 'undefined') {
    const bytes = await readLimited(response, MAX_IMAGE_BYTES);
    const mime = (response.headers.get('content-type') || 'image/png').split(';')[0]?.trim() || 'image/png';
    return bytesToDataUrl(bytes, mime);
  }

  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) throw new Error('Image is too large');
  const blob = await response.blob();
  if (blob.size > MAX_IMAGE_BYTES) throw new Error('Image is too large');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Scan rootEl for all <img> elements, fetch each src as a base64 data URL,
 * and return a Map from original src to data URL.
 * Images that fail to load are silently skipped.
 */
export async function prefetchImagesFromDom(rootEl: HTMLElement): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const imgs = rootEl.querySelectorAll('img');
  const seen = new Set<string>();

  await Promise.all(
    [...imgs].map(async (img) => {
      const src = img.getAttribute('src') || img.src;
      if (!src || seen.has(src)) return;
      seen.add(src);
      try {
        const dataUrl = await fetchImageAsDataUrl(src);
        map.set(src, dataUrl);
      } catch {
        // silently skip images that fail to prefetch
      }
    }),
  );

  return map;
}
