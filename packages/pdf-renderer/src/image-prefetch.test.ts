import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { prefetchImagesFromDom } from './image-prefetch.js';

function rootWithSrcs(srcs: string[]): HTMLElement {
  const imgs = srcs.map((src) => ({
    getAttribute: (name: string) => (name === 'src' ? src : null),
    src,
  }));
  return {
    querySelectorAll: () => imgs,
  } as unknown as HTMLElement;
}

describe('prefetchImagesFromDom', () => {
  it('fetches https and data URLs and skips other schemes', async () => {
    const calls: string[] = [];
    const original = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      calls.push(String(input));
      return new Response(Uint8Array.from([1, 2, 3]), {
        status: 200,
        headers: { 'content-type': 'image/png' },
      });
    }) as typeof fetch;

    try {
      const map = await prefetchImagesFromDom(
        rootWithSrcs([
          'http://127.0.0.1/secret.png',
          'javascript:alert(1)',
          'https://cdn.example/a.png',
          'data:image/png;base64,aaaa',
        ]),
      );
      assert.deepEqual(calls, ['https://cdn.example/a.png']);
      assert.equal(map.get('data:image/png;base64,aaaa'), 'data:image/png;base64,aaaa');
      assert.equal(map.has('http://127.0.0.1/secret.png'), false);
      assert.equal(map.has('javascript:alert(1)'), false);
      assert.ok(map.get('https://cdn.example/a.png')?.startsWith('data:image/png;base64,'));
    } finally {
      globalThis.fetch = original;
    }
  });
});
