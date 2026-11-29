# pdf-service

Local HTTP front for `@docengine/pdf-renderer`. It accepts the same JSON as a DocEngine.pro render call (`POST /api/v1/render/pdf`) so a Salesforce Named Credential or another private caller can point at it.

This is not a Vite demo, and it is not the hosted DocEngine.pro API. It is one Node process. Do not put it on a public interface without `PDF_SERVICE_API_KEY` and TLS in front of it.

By default the process listens on `127.0.0.1` only. A render runs in a worker thread with a V8 heap cap, a timeout (the worker is terminated), and a concurrency cap. Extra requests get **503** instead of queueing bodies in memory. Failures return `{ "error": "PDF generation failed." }` with no renderer message.

## Run

From the repo root:

```bash
npm run dev:pdf
```

`GET /health` stays open. Render routes require the API key when `PDF_SERVICE_API_KEY` is set.

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/health` | | `{ "ok": true }` |
| POST | `/api/v1/render/pdf` | template + document, or a doc with `blocks` | `application/pdf` |
| POST | `/pdf/generate` | same | `application/pdf` |
| POST | `/html/generate` | `template` + `document` | `text/html` |

## Auth

Leave `PDF_SERVICE_API_KEY` unset for loopback-only local use. When it is set, send one of:

- `Authorization: Bearer <key>`
- `X-Api-Key: <key>`
- `Authorization: Basic` with the key as the password (username is ignored; Salesforce Named Credential uses `api`)

## Environment

| Name | Default |
|---|---|
| `PDF_SERVICE_HOST` | `127.0.0.1` |
| `PORT` | `3920` |
| `PDF_SERVICE_API_KEY` | unset (no auth) |
| `PDF_MAX_BODY_BYTES` | 5 MiB |
| `PDF_SERVICE_RENDER_TIMEOUT_MS` | `30000` |
| `PDF_SERVICE_MAX_CONCURRENCY` | `2` |
| `PDF_SERVICE_MAX_OUTPUT_BYTES` | 25 MiB |
| `PDF_SERVICE_WORKER_HEAP_MB` | `256` |
| `PDF_SERVICE_WORKER_STACK_MB` | `4` |

`HOST` is ignored. Only `PDF_SERVICE_HOST` changes the bind address. Starting on a non-loopback address without an API key prints a warning.
