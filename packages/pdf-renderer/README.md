# `@docengine/pdf-renderer`

PDF (pdfmake) and HTML export for DocEngine documents.

TypeScript sources live in `src/` and compile to `dist/`. Entry points:

- `@docengine/pdf-renderer` — Node / server. This entry does not download image URLs. Font `families` paths are ignored (presets only). pdfmake `image` fields must be `data:` URLs.
- `@docengine/pdf-renderer/browser` — browser bundle helpers. Preview PDF export may fetch public `https` images. On the server that fetch refuses private, loopback, and metadata hosts.

`fonts-browser-vfs.js` is a generated base64 font VFS (see `npm run build:vfs`) and remains JavaScript under `allowJs`, along with SF stubs (`*.sf-stub.js`).
