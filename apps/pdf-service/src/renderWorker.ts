/**
 * Isolated PDF/HTML render. The parent terminates this thread on timeout.
 */
import { parentPort, workerData } from 'node:worker_threads';
import {
  generateDocumentPdf,
  generateHtmlFromTemplate,
  generatePdfFromTemplate,
} from '@docengine/pdf-renderer';
import type { RenderJob } from './renderJob.js';

function postOk(result: { mimeType: string; filename: string; body: Buffer }): void {
  if (!parentPort) throw new Error('renderWorker must run as a Worker');
  const bytes = new Uint8Array(result.body.byteLength);
  bytes.set(result.body);
  parentPort.postMessage(
    {
      ok: true,
      mimeType: result.mimeType,
      filename: result.filename,
      buffer: bytes,
    },
    [bytes.buffer],
  );
}

async function run(): Promise<void> {
  if (!parentPort) throw new Error('renderWorker must run as a Worker');
  const job = workerData as RenderJob;

  if (job?.op === 'document-pdf') {
    const pdf = await generateDocumentPdf(
      job.doc as Parameters<typeof generateDocumentPdf>[0],
      {
        pageSetup: job.options.pageSetup,
        fonts: job.options.fonts,
        fieldValueStyle: job.options.fieldValueStyle,
        fieldHighlight: job.options.fieldHighlight,
        hideEmptyValues: job.options.hideEmptyValues === true,
      } as Parameters<typeof generateDocumentPdf>[1],
    );
    postOk({
      mimeType: 'application/pdf',
      filename: 'document.pdf',
      body: Buffer.isBuffer(pdf) ? pdf : Buffer.from(pdf),
    });
    return;
  }

  if (job?.op === 'template-pdf') {
    const pdf = await generatePdfFromTemplate({
      template: job.input.template,
      document: job.input.document,
      pageSetup: job.input.pageSetup,
      fonts: job.input.fonts,
      fieldValueStyle: job.input.fieldValueStyle,
      fieldHighlight: job.input.fieldHighlight,
      hideEmptyValues: job.input.hideEmptyValues === true,
    } as Parameters<typeof generatePdfFromTemplate>[0]);
    postOk({
      mimeType: 'application/pdf',
      filename: 'document.pdf',
      body: Buffer.isBuffer(pdf) ? pdf : Buffer.from(pdf),
    });
    return;
  }

  if (job?.op === 'template-html') {
    const html = await generateHtmlFromTemplate({
      template: job.input.template,
      document: job.input.document,
      pageSetup: job.input.pageSetup,
      fieldValueStyle: job.input.fieldValueStyle,
      fieldHighlight: job.input.fieldHighlight,
      fullDocument: job.input.fullDocument ?? true,
      cssOverride: job.input.cssOverride,
    } as Parameters<typeof generateHtmlFromTemplate>[0]);
    postOk({
      mimeType: 'text/html; charset=utf-8',
      filename: 'document.html',
      body: Buffer.from(html, 'utf8'),
    });
    return;
  }

  throw new Error('Unknown render job');
}

run().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  parentPort?.postMessage({ ok: false, error: message });
});
