import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { pathToFileURL } from 'node:url';
import { isAuthorized } from './auth.js';
import { assertBindAllowed, loadConfig, type PdfServiceConfig } from './config.js';
import { createRenderGate } from './gate.js';
import { HttpError } from './httpError.js';
import { renderInWorker } from './renderInWorker.js';
import { RenderFailed, type RenderJob, type RenderOutput } from './renderJob.js';
import { sanitizeFonts } from './sanitizeFonts.js';

export type RenderFn = (job: RenderJob) => Promise<RenderOutput>;

const GENERIC_FAILURE = 'PDF generation failed.';

function sendJson(res: ServerResponse, status: number, payload: Record<string, unknown>): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

async function readJsonBody(req: IncomingMessage, maxBodyBytes: number): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > maxBodyBytes) {
      throw new HttpError(413, 'Request body is too large.');
    }
    chunks.push(buf);
  }

  if (!chunks.length) return null;
  const raw = Buffer.concat(chunks).toString('utf8');
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new HttpError(400, 'Request body must be JSON.');
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isDoc(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && Array.isArray(value.blocks);
}

function pdfOptions(body: Record<string, unknown>, pageSetup?: unknown) {
  return {
    pageSetup: pageSetup ?? body.pageSetup,
    fonts: sanitizeFonts(body.fonts),
    fieldValueStyle: body.fieldValueStyle,
    fieldHighlight: body.fieldHighlight,
    hideEmptyValues: body.hideEmptyValues === true,
  };
}

function buildJob(route: 'pdf' | 'html', body: unknown): RenderJob {
  if (!isRecord(body)) {
    throw new HttpError(400, 'Request body is required.');
  }

  if (route === 'html') {
    if (!isRecord(body.template) || !isRecord(body.document)) {
      throw new HttpError(400, 'Request must include "template" and "document" objects.');
    }
    return {
      op: 'template-html',
      input: {
        template: body.template,
        document: body.document,
        pageSetup: body.pageSetup,
        fieldValueStyle: body.fieldValueStyle,
        fieldHighlight: body.fieldHighlight,
        fullDocument: typeof body.fullDocument === 'boolean' ? body.fullDocument : true,
        cssOverride: typeof body.cssOverride === 'string' ? body.cssOverride : undefined,
      },
    };
  }

  const selfContained = isDoc(body.doc) ? body.doc : isDoc(body.document) ? body.document : null;
  if (selfContained) {
    return {
      op: 'document-pdf',
      doc: selfContained,
      options: pdfOptions(body, body.pageSetup ?? selfContained.pageSetup),
    };
  }

  if (body.template && body.document) {
    return {
      op: 'template-pdf',
      input: {
        template: body.template,
        document: body.document,
        ...pdfOptions(body),
      },
    };
  }

  throw new HttpError(
    400,
    'Request must include "template" + "document" (fields export), or a self-contained "doc" / "document" with blocks.',
  );
}

function sendOutput(res: ServerResponse, output: RenderOutput): void {
  const headers: Record<string, number | string> = {
    'Content-Type': output.contentType,
    'Content-Length': output.body.length,
  };
  if (output.contentType.startsWith('application/pdf')) {
    headers['Content-Disposition'] = 'inline; filename="document.pdf"';
  }
  res.writeHead(200, headers);
  res.end(output.body);
}

/** Caps how long a client can hold a concurrency slot while trickling the body. */
const REQUEST_IDLE_MS = 30_000;

export function createPdfServer(options?: {
  config?: PdfServiceConfig;
  render?: RenderFn;
}): ReturnType<typeof createServer> {
  const config = options?.config ?? loadConfig();
  const render = options?.render ?? ((job: RenderJob) => renderInWorker(job, config));
  const gate = createRenderGate(config.maxConcurrency);

  const server = createServer(async (req, res) => {
    let held = false;
    try {
      const pathOnly = (req.url ?? '').split('?')[0] ?? '';

      if (req.method === 'GET' && pathOnly === '/health') {
        sendJson(res, 200, { ok: true, service: 'pdf-service' });
        return;
      }

      const route =
        req.method === 'POST' && (pathOnly === '/pdf/generate' || pathOnly === '/api/v1/render/pdf')
          ? 'pdf'
          : req.method === 'POST' && pathOnly === '/html/generate'
            ? 'html'
            : null;

      if (!route) {
        sendJson(res, 404, { error: 'Not found' });
        req.resume();
        return;
      }

      if (!isAuthorized(req, config.apiKey)) {
        sendJson(res, 401, { error: 'Unauthorized' });
        req.resume();
        return;
      }

      if (!gate.tryAcquire()) {
        sendJson(res, 503, { error: 'PDF service is busy.' });
        req.resume();
        return;
      }
      held = true;

      const body = await readJsonBody(req, config.maxBodyBytes);
      const job = buildJob(route, body);
      const output = await render(job);
      if (!res.headersSent) sendOutput(res, output);
    } catch (err) {
      if (err instanceof HttpError) {
        if (!res.headersSent) sendJson(res, err.status, { error: err.message });
        return;
      }
      const detail = err instanceof RenderFailed ? err.detail : err;
      console.error('pdf-service render failed:', detail);
      if (!res.headersSent) sendJson(res, 500, { error: GENERIC_FAILURE });
    } finally {
      if (held) gate.release();
    }
  });

  server.requestTimeout = REQUEST_IDLE_MS;
  server.headersTimeout = REQUEST_IDLE_MS;
  return server;
}

export function startPdfService(overrides?: {
  config?: PdfServiceConfig;
  render?: RenderFn;
}): ReturnType<typeof createServer> {
  const config = overrides?.config ?? loadConfig();
  assertBindAllowed(config);
  const server = createPdfServer({ config, render: overrides?.render });
  server.listen(config.port, config.host, () => {
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : config.port;
    console.log(
      `pdf-service listening on http://${config.host}:${port} (auth ${config.apiKey ? 'on' : 'off'})`,
    );
  });
  return server;
}

function invokedAsEntry(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return import.meta.url === pathToFileURL(entry).href;
  } catch {
    return false;
  }
}

if (invokedAsEntry()) {
  startPdfService();
}
