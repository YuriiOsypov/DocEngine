import { parentPort, workerData } from 'node:worker_threads';

const mode = workerData && typeof workerData === 'object' ? workerData.mode : undefined;

if (mode === 'throw') {
  throw new Error('SECRET stack from worker');
}

if (mode === 'fail') {
  parentPort?.postMessage({ ok: false, error: 'SECRET internal renderer path' });
} else if (mode === 'big') {
  const bytes = new Uint8Array(64);
  parentPort?.postMessage(
    { ok: true, mimeType: 'application/pdf', filename: 'document.pdf', buffer: bytes },
    [bytes.buffer],
  );
} else {
  const sleepMs = Number(workerData?.sleepMs ?? 60_000);
  setTimeout(() => {
    const bytes = new Uint8Array(Buffer.from('%PDF-1.4'));
    parentPort?.postMessage(
      { ok: true, mimeType: 'application/pdf', filename: 'document.pdf', buffer: bytes },
      [bytes.buffer],
    );
  }, sleepMs);
}
