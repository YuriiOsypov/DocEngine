/**
 * pdf-service limits and bind address.
 * Env:
 *   PDF_SERVICE_HOST (default 127.0.0.1) — set only to expose the process
 *   PORT (default 3920)
 *   PDF_SERVICE_API_KEY (unset = no auth on loopback; required before a non-loopback bind)
 *   PDF_MAX_BODY_BYTES (default 5 MiB)
 *   PDF_SERVICE_RENDER_TIMEOUT_MS (default 30000)
 *   PDF_SERVICE_MAX_CONCURRENCY (default 2)
 *   PDF_SERVICE_MAX_OUTPUT_BYTES (default 25 MiB)
 *   PDF_SERVICE_WORKER_HEAP_MB (default 256)
 *   PDF_SERVICE_WORKER_STACK_MB (default 4)
 */

import type { ResourceLimits } from 'node:worker_threads';

const MB = 1024 * 1024;

export type PdfServiceConfig = {
  host: string;
  port: number;
  apiKey: string | null;
  maxBodyBytes: number;
  timeoutMs: number;
  maxConcurrency: number;
  maxOutputBytes: number;
  workerHeapMb: number;
  workerStackMb: number;
};

function envInt(env: NodeJS.ProcessEnv, name: string, fallback: number, min: number): number {
  const raw = env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min) return fallback;
  return Math.floor(n);
}

function envPort(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 65535) return fallback;
  return n;
}

export function isLoopbackHost(host: string): boolean {
  const normalized = host.trim().toLowerCase().replace(/^\[|\]$/g, '');
  return normalized === '127.0.0.1' || normalized === 'localhost' || normalized === '::1';
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): PdfServiceConfig {
  const host = env.PDF_SERVICE_HOST?.trim() || '127.0.0.1';
  const apiKey = env.PDF_SERVICE_API_KEY?.trim() || null;
  return {
    host,
    port: envPort(env.PORT, 3920),
    apiKey,
    maxBodyBytes: envInt(env, 'PDF_MAX_BODY_BYTES', 5 * MB, 1),
    timeoutMs: envInt(env, 'PDF_SERVICE_RENDER_TIMEOUT_MS', 30_000, 1_000),
    maxConcurrency: envInt(env, 'PDF_SERVICE_MAX_CONCURRENCY', 2, 1),
    maxOutputBytes: envInt(env, 'PDF_SERVICE_MAX_OUTPUT_BYTES', 25 * MB, 64 * 1024),
    workerHeapMb: envInt(env, 'PDF_SERVICE_WORKER_HEAP_MB', 256, 16),
    workerStackMb: envInt(env, 'PDF_SERVICE_WORKER_STACK_MB', 4, 1),
  };
}

export function workerResourceLimits(config: PdfServiceConfig): ResourceLimits {
  return {
    maxOldGenerationSizeMb: config.workerHeapMb,
    stackSizeMb: config.workerStackMb,
  };
}

/** Startup warning when the process is reachable without a key. */
export function exposureWarning(config: PdfServiceConfig): string | null {
  if (!config.apiKey && !isLoopbackHost(config.host)) {
    return 'pdf-service is reachable beyond loopback without PDF_SERVICE_API_KEY. Set a key before exposing it.';
  }
  return null;
}

/** Refuses to bind a non-loopback address until an API key is configured. */
export function assertBindAllowed(config: PdfServiceConfig): void {
  const warning = exposureWarning(config);
  if (warning) throw new Error(warning);
}
