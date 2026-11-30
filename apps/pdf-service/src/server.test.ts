import assert from 'node:assert/strict';
import { once } from 'node:events';
import http from 'node:http';
import { describe, it } from 'node:test';
import { loadConfig } from './config.js';
import type { RenderFn } from './server.js';
import { createPdfServer, startPdfService } from './server.js';

const pdf = {
  contentType: 'application/pdf',
  filename: 'document.pdf',
  body: Buffer.from('%PDF-1.4'),
};

function pdfBody(): string {
  return JSON.stringify({ template: { kind: 'template' }, document: { kind: 'field' } });
}

function post(
  port: number,
  body: string,
  headers: Record<string, string> = {},
  path = '/api/v1/render/pdf',
): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path,
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'content-length': Buffer.byteLength(body),
          ...headers,
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 0,
            text: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    req.on('error', reject);
    req.end(body);
  });
}

async function withServer(
  render: RenderFn,
  env: NodeJS.ProcessEnv,
  fn: (port: number) => Promise<void>,
): Promise<void> {
  const config = { ...loadConfig(env), port: 0 };
  const server = createPdfServer({ config, render });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('expected a TCP port');
  try {
    await fn(addr.port);
  } finally {
    server.close();
    await once(server, 'close');
  }
}

describe('pdf-service http', () => {
  it('listens on 127.0.0.1 by default', async () => {
    const server = startPdfService({
      config: { ...loadConfig({}), port: 0 },
      render: async () => pdf,
    });
    await once(server, 'listening');
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    assert.equal(addr.address, '127.0.0.1');
    server.close();
    await once(server, 'close');
  });

  it('caps request and headers timeouts at 30s', () => {
    const server = createPdfServer({
      config: loadConfig({}),
      render: async () => pdf,
    });
    assert.equal(server.requestTimeout, 30_000);
    assert.equal(server.headersTimeout, 30_000);
    server.close();
  });

  it('requires PDF_SERVICE_API_KEY when configured', async () => {
    const key = 'de_test_key';
    await withServer(async () => pdf, { PDF_SERVICE_API_KEY: key }, async (port) => {
      const health = await new Promise<{ status: number }>((resolve, reject) => {
        http.get({ host: '127.0.0.1', port, path: '/health' }, (res) => {
          res.resume();
          res.on('end', () => resolve({ status: res.statusCode ?? 0 }));
        }).on('error', reject);
      });
      assert.equal(health.status, 200);

      const missing = await post(port, pdfBody());
      assert.equal(missing.status, 401);
      assert.equal(missing.text.includes(key), false);
      assert.deepEqual(JSON.parse(missing.text), { error: 'Unauthorized' });

      const basic = Buffer.from(`api:${key}`).toString('base64');
      const ok = await post(port, pdfBody(), { authorization: `Basic ${basic}` });
      assert.equal(ok.status, 200);
      assert.equal(ok.text.startsWith('%PDF'), true);
    });
  });

  it('returns a generic 500 and hides renderer errors', async () => {
    const secret = 'SECRET /tmp/customer-template';
    const logged: unknown[][] = [];
    const original = console.error;
    console.error = (...args: unknown[]) => {
      logged.push(args);
    };
    try {
      await withServer(
        async () => {
          throw new Error(secret);
        },
        {},
        async (port) => {
          const res = await post(port, pdfBody());
          assert.equal(res.status, 500);
          assert.deepEqual(JSON.parse(res.text), { error: 'PDF generation failed.' });
          assert.equal(res.text.includes('SECRET'), false);
          assert.equal(res.text.includes('/tmp/'), false);
        },
      );
    } finally {
      console.error = original;
    }
    const logText = logged
      .flat()
      .map((entry) => (entry instanceof Error ? `${entry.name}: ${entry.message}` : String(entry)))
      .join('\n');
    assert.match(logText, /SECRET/);
  });

  it('does not echo JSON parser errors', async () => {
    await withServer(async () => pdf, {}, async (port) => {
      const res = await post(port, '{"template":');
      assert.equal(res.status, 400);
      assert.deepEqual(JSON.parse(res.text), { error: 'Request body must be JSON.' });
      assert.equal(res.text.includes('Unexpected'), false);
    });
  });

  it('returns 413 when the body exceeds the configured limit', async () => {
    await withServer(async () => pdf, { PDF_MAX_BODY_BYTES: '32' }, async (port) => {
      const res = await post(port, '{"template":{"a":1},"document":{"b":2}}');
      assert.equal(res.status, 413);
      assert.deepEqual(JSON.parse(res.text), { error: 'Request body is too large.' });
    });
  });

  it('strips fonts.families before render', async () => {
    let seenFonts: unknown;
    await withServer(
      async (job) => {
        seenFonts = job.op === 'template-pdf' ? job.input.fonts : undefined;
        return pdf;
      },
      {},
      async (port) => {
        const body = JSON.stringify({
          template: { kind: 'template' },
          document: { kind: 'field' },
          fonts: {
            preset: 'dejavu',
            families: { Evil: { normal: '/etc/passwd' } },
          },
        });
        const res = await post(port, body);
        assert.equal(res.status, 200);
      },
    );
    assert.deepEqual(seenFonts, { preset: 'dejavu' });
  });

  it('rejects work past the concurrency cap', async () => {
    let calls = 0;
    let release: (() => void) | undefined;
    let entered: (() => void) | undefined;
    const enteredPromise = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const render: RenderFn = () =>
      new Promise((resolve) => {
        calls += 1;
        entered?.();
        release = () => resolve(pdf);
      });

    await withServer(render, { PDF_SERVICE_MAX_CONCURRENCY: '1' }, async (port) => {
      const first = post(port, pdfBody());
      await enteredPromise;
      const second = await post(port, pdfBody());
      assert.equal(second.status, 503);
      assert.deepEqual(JSON.parse(second.text), { error: 'PDF service is busy.' });
      assert.equal(calls, 1);
      release?.();
      const done = await first;
      assert.equal(done.status, 200);
    });
  });
});
