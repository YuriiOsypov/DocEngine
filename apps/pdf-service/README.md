# pdf-service

Local HTTP front for `@docengine/pdf-renderer`. It accepts the same JSON as a DocEngine.pro render call (`POST /api/v1/render/pdf`) so a Salesforce Named Credential or another private caller can point at it.

This is not a Vite demo, and it is not the hosted DocEngine.pro API. It is one Node process. Put TLS in front of it before it is reachable off the machine.

By default the process listens on `127.0.0.1` only. It refuses to start on any other address until `PDF_SERVICE_API_KEY` is set. A render runs in a worker thread with a V8 heap cap, a timeout (the worker is terminated), and a concurrency cap. Extra requests get **503** instead of queueing bodies in memory. Request and headers idle timeouts are 30 s so a slow upload cannot hold a concurrency slot indefinitely. Request bodies are capped (default 5 MiB) and PDF output is capped (default 25 MiB). Failures return `{ "error": "PDF generation failed." }` with no renderer message.

## Fonts

`fonts.families` is ignored. Only named presets (`dejavu`, `Inter`, `Roboto`) and an optional `defaultFont` label are accepted. Callers cannot point the Node font loader at arbitrary filesystem paths.

## Images

The Node PDF path does not request image URLs. Image and signature fields become their caption (or `[Image]`). Before pdfmake runs, any `image` string that is not a `data:` URL is rejected. `POST /html/generate` may include an `<img src>` in the HTML it returns; this process does not fetch that URL.

Browser preview export is the path that downloads images. On the server that download allows only public `https` hosts, follows a redirect only after the next URL passes the same check, and stops at 8 MiB. Loopback, private, link-local, and cloud metadata addresses are refused, including when a public name resolves to one of them.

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

`HOST` is ignored. Only `PDF_SERVICE_HOST` changes the bind address. A non-loopback address without an API key fails at startup.
