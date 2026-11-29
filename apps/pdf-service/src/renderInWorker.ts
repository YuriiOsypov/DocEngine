/**
 * Run one render in a worker_threads Worker.
 * On timeout the worker is terminated (hard kill), not only raced.
 */
import { Worker, type ResourceLimits } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import type { PdfServiceConfig } from './config.js';
import { workerResourceLimits } from './config.js';
import { RenderFailed, type RenderJob, type RenderOutput } from './renderJob.js';

const defaultWorkerUrl = new URL('./renderWorker.js', import.meta.url);

export type RunRenderWorkerOptions = {
  workerData: unknown;
  timeoutMs: number;
  maxOutputBytes: number;
  workerPath?: string;
  resourceLimits?: ResourceLimits;
};

function toBuffer(raw: unknown): Buffer | null {
  if (Buffer.isBuffer(raw)) return raw;
  if (raw instanceof Uint8Array) return Buffer.from(raw);
  if (raw instanceof ArrayBuffer) return Buffer.from(raw);
  return null;
}

export function runRenderWorker(options: RunRenderWorkerOptions): Promise<RenderOutput> {
  const workerPath = options.workerPath ?? fileURLToPath(defaultWorkerUrl);

  return new Promise<RenderOutput>((resolve, reject) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const worker = new Worker(workerPath, {
      workerData: options.workerData,
      ...(options.resourceLimits ? { resourceLimits: options.resourceLimits } : {}),
    });

    const finish = (err: RenderFailed | null, result?: RenderOutput) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      void worker.terminate().catch(() => undefined);
      if (err) reject(err);
      else if (result) resolve(result);
      else reject(new RenderFailed('worker returned no result'));
    };

    timer = setTimeout(() => {
      finish(new RenderFailed(`render timed out after ${options.timeoutMs}ms`));
    }, options.timeoutMs);

    worker.on('message', (msg: unknown) => {
      const payload = msg as {
        ok?: boolean;
        error?: string;
        buffer?: Buffer | Uint8Array | ArrayBuffer;
        mimeType?: string;
        filename?: string;
      };
      if (!payload || payload.ok !== true) {
        finish(new RenderFailed(payload?.error ? String(payload.error) : 'worker failed'));
        return;
      }
      const body = toBuffer(payload.buffer);
      if (!body) {
        finish(new RenderFailed('worker returned no buffer'));
        return;
      }
      if (body.length > options.maxOutputBytes) {
        finish(
          new RenderFailed(`output ${body.length} exceeds ${options.maxOutputBytes} bytes`),
        );
        return;
      }
      finish(null, {
        body,
        contentType: String(payload.mimeType || 'application/octet-stream'),
        filename: String(payload.filename || 'document'),
      });
    });

    worker.on('error', (error) => {
      finish(new RenderFailed(error instanceof Error ? error.message : String(error)));
    });

    worker.on('exit', (code) => {
      if (settled) return;
      if (code === 0) {
        finish(new RenderFailed('worker exited before sending a result'));
        return;
      }
      finish(new RenderFailed(`worker exited with code ${code}`));
    });
  });
}

export function renderInWorker(job: RenderJob, config: PdfServiceConfig): Promise<RenderOutput> {
  return runRenderWorker({
    workerData: job,
    timeoutMs: config.timeoutMs,
    maxOutputBytes: config.maxOutputBytes,
    resourceLimits: workerResourceLimits(config),
  });
}
