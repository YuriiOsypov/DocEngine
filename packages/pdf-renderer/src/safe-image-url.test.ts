import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { assertSafeHttpsImageUrl, setImageHostLookupForTests } from './safe-image-url.js';

describe('assertSafeHttpsImageUrl', () => {
  afterEach(() => {
    setImageHostLookupForTests(null);
  });

  it('allows a public address and a name that resolves to one', async () => {
    const literal = await assertSafeHttpsImageUrl('https://1.1.1.1/logo.png');
    assert.equal(literal.hostname, '1.1.1.1');

    setImageHostLookupForTests(async () => ['1.1.1.1']);
    const named = await assertSafeHttpsImageUrl('https://cdn.example/logo.png');
    assert.equal(named.hostname, 'cdn.example');
  });

  it('rejects private literals, metadata names, and names that resolve internally', async () => {
    await assert.rejects(() => assertSafeHttpsImageUrl('https://127.0.0.1/secret'), /not allowed/);
    await assert.rejects(() => assertSafeHttpsImageUrl('https://10.1.2.3/a.png'), /not allowed/);
    await assert.rejects(() => assertSafeHttpsImageUrl('https://169.254.169.254/latest/meta-data'), /not allowed/);
    await assert.rejects(() => assertSafeHttpsImageUrl('https://[::1]/secret'), /not allowed/);
    await assert.rejects(() => assertSafeHttpsImageUrl('http://cdn.example/a.png'), /not allowed/);
    await assert.rejects(
      () => assertSafeHttpsImageUrl('https://metadata.google.internal/computeMetadata/v1/'),
      /not allowed/,
    );

    setImageHostLookupForTests(async () => ['127.0.0.1']);
    await assert.rejects(() => assertSafeHttpsImageUrl('https://cdn.example/a.png'), /not allowed/);
  });
});
