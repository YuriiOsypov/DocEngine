import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { RenderFailed } from './renderJob.js';
import { runRenderWorker } from './renderInWorker.js';

const workerPath = fileURLToPath(new URL('../fixtures/worker.mjs', import.meta.url));

async function run(workerData: unknown, timeoutMs: number, maxOutputBytes = 1024) {
  return runRenderWorker({
    workerPath,
    workerData,
    timeoutMs,
    maxOutputBytes,
  });
}

describe('runRenderWorker', () => {
  it('terminates a render that exceeds the timeout', async () => {
    const started = Date.now();
    await assert.rejects(
      () => run({ sleepMs: 30_000 }, 150),
      (err: unknown) => {
        assert.ok(err instanceof RenderFailed);
        assert.equal(err.message, 'PDF generation failed.');
        assert.match(err.detail, /timed out/);
        return true;
      },
    );
    assert.ok(Date.now() - started < 2_000);
  });

  it('hides worker failures behind a generic error', async () => {
    await assert.rejects(
      () => run({ mode: 'fail' }, 1_000),
      (err: unknown) => {
        assert.ok(err instanceof RenderFailed);
        assert.equal(err.message, 'PDF generation failed.');
        assert.equal(err.message.includes('SECRET'), false);
        assert.match(err.detail, /SECRET internal/);
        return true;
      },
    );

    await assert.rejects(
      () => run({ mode: 'throw' }, 1_000),
      (err: unknown) => {
        assert.ok(err instanceof RenderFailed);
        assert.equal(err.message, 'PDF generation failed.');
        assert.equal(err.message.includes('SECRET'), false);
        assert.match(err.detail, /SECRET stack/);
        return true;
      },
    );
  });

  it('rejects output over the size cap', async () => {
    await assert.rejects(
      () => run({ mode: 'big' }, 1_000, 16),
      (err: unknown) => {
        assert.ok(err instanceof RenderFailed);
        assert.equal(err.message, 'PDF generation failed.');
        assert.match(err.detail, /exceeds/);
        return true;
      },
    );
  });
});
