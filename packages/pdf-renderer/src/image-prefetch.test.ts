import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { prefetchImagesFromDom } from './image-prefetch.js';
import { setImageHostLookupForTests } from './safe-image-url.js';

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
  afterEach(() => {
    setImageHostLookupForTests(null);
  });

  it('fetches public https and data URLs and skips other schemes', async () => {
    const calls: string[] = [];
    const original = globalThis.fetch;
    setImageHostLookupForTests(async () => ['1.1.1.1']);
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
          'https://127.0.0.1/secret.png',
          'https://169.254.169.254/latest/meta-data',
          'javascript:alert(1)',
          'https://cdn.example/a.png',
          'data:image/png;base64,aaaa',
        ]),
      );
      assert.deepEqual(calls, ['https://cdn.example/a.png']);
      assert.equal(map.get('data:image/png;base64,aaaa'), 'data:image/png;base64,aaaa');
      assert.equal(map.has('http://127.0.0.1/secret.png'), false);
      assert.equal(map.has('https://127.0.0.1/secret.png'), false);
      assert.equal(map.has('https://169.254.169.254/latest/meta-data'), false);
      assert.equal(map.has('javascript:alert(1)'), false);
      assert.ok(map.get('https://cdn.example/a.png')?.startsWith('data:image/png;base64,'));
    } finally {
      globalThis.fetch = original;
    }
  });

  it('does not follow a redirect onto a private host', async () => {
    const calls: string[] = [];
    const original = globalThis.fetch;
    setImageHostLookupForTests(async () => ['1.1.1.1']);
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      calls.push(String(input));
      return new Response(null, {
        status: 302,
        headers: { location: 'https://127.0.0.1/secret.png' },
      });
    }) as typeof fetch;

    try {
      const map = await prefetchImagesFromDom(rootWithSrcs(['https://cdn.example/redir.png']));
      assert.deepEqual(calls, ['https://cdn.example/redir.png']);
      assert.equal(map.has('https://cdn.example/redir.png'), false);
    } finally {
      globalThis.fetch = original;
    }
  });
});
