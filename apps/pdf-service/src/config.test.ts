import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { assertBindAllowed, exposureWarning, isLoopbackHost, loadConfig } from './config.js';

describe('loadConfig', () => {
  it('binds loopback unless PDF_SERVICE_HOST is set', () => {
    assert.equal(loadConfig({}).host, '127.0.0.1');
    assert.equal(loadConfig({ HOST: '0.0.0.0' }).host, '127.0.0.1');
    assert.equal(loadConfig({ PDF_SERVICE_HOST: '0.0.0.0' }).host, '0.0.0.0');
  });

  it('treats a blank API key as auth off', () => {
    assert.equal(loadConfig({}).apiKey, null);
    assert.equal(loadConfig({ PDF_SERVICE_API_KEY: '   ' }).apiKey, null);
    assert.equal(loadConfig({ PDF_SERVICE_API_KEY: 'secret' }).apiKey, 'secret');
  });

  it('defaults timeout and concurrency', () => {
    const config = loadConfig({});
    assert.equal(config.timeoutMs, 30_000);
    assert.equal(config.maxConcurrency, 2);
    assert.equal(config.port, 3920);
    assert.equal(config.maxBodyBytes, 5 * 1024 * 1024);
  });

  it('warns only when exposed without a key', () => {
    assert.equal(exposureWarning(loadConfig({})), null);
    assert.equal(
      exposureWarning(loadConfig({ PDF_SERVICE_HOST: '0.0.0.0', PDF_SERVICE_API_KEY: 'k' })),
      null,
    );
    assert.match(
      exposureWarning(loadConfig({ PDF_SERVICE_HOST: '0.0.0.0' })) ?? '',
      /PDF_SERVICE_API_KEY/,
    );
  });

  it('refuses a non-loopback bind without an API key', () => {
    assert.throws(
      () => assertBindAllowed(loadConfig({ PDF_SERVICE_HOST: '0.0.0.0' })),
      /PDF_SERVICE_API_KEY/,
    );
    assert.doesNotThrow(() => assertBindAllowed(loadConfig({})));
    assert.doesNotThrow(() =>
      assertBindAllowed(loadConfig({ PDF_SERVICE_HOST: '0.0.0.0', PDF_SERVICE_API_KEY: 'k' })),
    );
  });
});

describe('isLoopbackHost', () => {
  it('recognizes ipv4, ipv6, and localhost', () => {
    assert.equal(isLoopbackHost('127.0.0.1'), true);
    assert.equal(isLoopbackHost('::1'), true);
    assert.equal(isLoopbackHost('[::1]'), true);
    assert.equal(isLoopbackHost('localhost'), true);
    assert.equal(isLoopbackHost('0.0.0.0'), false);
  });
});
