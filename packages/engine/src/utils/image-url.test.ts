import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { isAllowedImageUrl, setImageUrlAllowlist } from './image-url.js';

describe('isAllowedImageUrl', () => {
  afterEach(() => {
    setImageUrlAllowlist(null);
  });

  it('allows data, blob, https, and same-origin paths', () => {
    assert.equal(isAllowedImageUrl('data:image/png;base64,aaaa'), true);
    assert.equal(isAllowedImageUrl('blob:https://app.example/11111111-1111-1111-1111-111111111111'), true);
    assert.equal(isAllowedImageUrl('https://cdn.example/logo.png'), true);
    assert.equal(
      isAllowedImageUrl('/sfc/servlet.shepherd/version/renditionDownload?rendition=THUMB720BY480&versionId=068'),
      true,
    );
  });

  it('rejects http, protocol-relative, javascript, and file URLs', () => {
    assert.equal(isAllowedImageUrl('http://127.0.0.1/secret'), false);
    assert.equal(isAllowedImageUrl('http://169.254.169.254/latest/meta-data'), false);
    assert.equal(isAllowedImageUrl('//tracker.example/pixel.gif'), false);
    assert.equal(isAllowedImageUrl('javascript:alert(1)'), false);
    assert.equal(isAllowedImageUrl('file:///etc/passwd'), false);
    assert.equal(isAllowedImageUrl(''), false);
  });

  it('rejects https targets that are loopback, private, or metadata hosts', () => {
    assert.equal(isAllowedImageUrl('https://127.0.0.1/secret'), false);
    assert.equal(isAllowedImageUrl('https://10.0.0.5/logo.png'), false);
    assert.equal(isAllowedImageUrl('https://192.168.1.10/logo.png'), false);
    assert.equal(isAllowedImageUrl('https://169.254.169.254/latest/meta-data'), false);
    assert.equal(isAllowedImageUrl('https://[::1]/secret'), false);
    assert.equal(isAllowedImageUrl('https://metadata.google.internal/computeMetadata/v1/'), false);
    assert.equal(isAllowedImageUrl('https://cdn.example/logo.png'), true);
    assert.equal(isAllowedImageUrl('https://1.1.1.1/logo.png'), true);
  });

  it('lets a host allowlist permit http without reopening javascript', () => {
    setImageUrlAllowlist((url) => url.startsWith('http://localhost'));
    assert.equal(isAllowedImageUrl('http://localhost:8008/logo.png'), true);
    assert.equal(isAllowedImageUrl('http://tracker.example/pixel.gif'), false);
    assert.equal(isAllowedImageUrl('javascript:alert(1)'), false);
  });
});
