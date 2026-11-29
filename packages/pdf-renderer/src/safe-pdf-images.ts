/**
 * pdfmake 0.2 treats a non-data: `image` string as a local file path on Node.
 * Walk a doc definition and refuse anything that is not a data: URL.
 */

function isDataImageUrl(value: string): boolean {
  return value.trim().toLowerCase().startsWith('data:');
}

export function assertSafePdfmakeImages(node: unknown): void {
  if (node == null) return;
  if (Array.isArray(node)) {
    for (const entry of node) assertSafePdfmakeImages(entry);
    return;
  }
  if (typeof node !== 'object') return;

  const obj = node as Record<string, unknown>;
  if (typeof obj.image === 'string' && !isDataImageUrl(obj.image)) {
    throw new Error('Image URL is not allowed');
  }

  for (const value of Object.values(obj)) {
    if (value && typeof value === 'object') assertSafePdfmakeImages(value);
  }
}
