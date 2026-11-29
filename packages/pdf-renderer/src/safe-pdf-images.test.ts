import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { assertSafePdfmakeImages } from './safe-pdf-images.js';

describe('assertSafePdfmakeImages', () => {
  it('allows data: image URLs and nested content without images', () => {
    assert.doesNotThrow(() =>
      assertSafePdfmakeImages({
        content: [
          { text: 'hello' },
          { image: 'data:image/png;base64,aaaa', width: 40 },
          { columns: [{ text: 'a' }, { stack: [{ text: 'b' }] }] },
        ],
      }),
    );
  });

  it('rejects filesystem and remote image strings', () => {
    assert.throws(
      () => assertSafePdfmakeImages({ content: [{ image: '/etc/passwd' }] }),
      /not allowed/,
    );
    assert.throws(
      () => assertSafePdfmakeImages({ content: [{ image: 'C:\\\\Windows\\\\Fonts\\\\arial.ttf' }] }),
      /not allowed/,
    );
    assert.throws(
      () => assertSafePdfmakeImages({ content: [{ image: 'https://cdn.example/a.png' }] }),
      /not allowed/,
    );
  });
});
