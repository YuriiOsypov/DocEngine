import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { IncomingMessage } from 'node:http';
import { isAuthorized } from './auth.js';

function request(headers: IncomingMessage['headers']): IncomingMessage {
  return { headers } as IncomingMessage;
}

describe('isAuthorized', () => {
  it('allows every request when no key is configured', () => {
    assert.equal(isAuthorized(request({}), null), true);
  });

  it('accepts Bearer, X-Api-Key, and Basic password', () => {
    const key = 'de_test_key';
    assert.equal(
      isAuthorized(request({ authorization: `Bearer ${key}` }), key),
      true,
    );
    assert.equal(isAuthorized(request({ 'x-api-key': key }), key), true);
    const basic = Buffer.from(`api:${key}`).toString('base64');
    assert.equal(isAuthorized(request({ authorization: `Basic ${basic}` }), key), true);
  });

  it('rejects a missing or wrong key without echoing it', () => {
    const key = 'de_test_key';
    assert.equal(isAuthorized(request({}), key), false);
    assert.equal(isAuthorized(request({ authorization: 'Bearer other' }), key), false);
    assert.equal(isAuthorized(request({ 'x-api-key': 'de_test_key_extra' }), key), false);
  });
});
