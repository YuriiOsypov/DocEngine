# Publishing `@docengine/*` to npmjs

CoreEngine (and other hosts) consume these packages from the registry:

| Package | Role |
|---------|------|
| `@docengine/engine` | Headless core |
| `@docengine/editor` | Embeddable template editor |
| `@docengine/pdf-renderer` | PDF/HTML export |
| `@docengine/field-date` | Date field plugin |

Unscoped [`docengine`](https://www.npmjs.com/package/docengine) on npmjs is an **unrelated** Markdown docs tool — do not publish under that name.

## Prerequisites

1. npm account with rights to the **`@docengine`** scope (create org at https://www.npmjs.com/org/create if needed).
2. Logged in: `npm login` then `npm whoami`.
3. Clean build from this monorepo root.

## Version

The four packages share one version. This tree is `0.1.0`. npmjs may still show `0.0.107` until the next publish.

Depend on them with a caret from `0.1.0` upward (`^0.1.0`). A `0.0.x` range does not work that way: `^0.0.107` matches only `0.0.107`, so every release used to force a bump of every internal dependency. Patch releases inside `0.1` do not.

Bump all four together before publish, and tag the repo `v0.1.0` (or the version you actually publish).

## Build

```bash
cd /path/to/docEngine
npm install
npm run build -w @docengine/engine
npm run build -w @docengine/field-date
npm run build -w @docengine/pdf-renderer
npm run build -w @docengine/editor
npm test
```

## Publish order

Publish dependencies first:

```bash
npm publish -w @docengine/engine --access public
npm publish -w @docengine/field-date --access public
npm publish -w @docengine/pdf-renderer --access public
npm publish -w @docengine/editor --access public
```

Confirm:

```bash
npm view @docengine/editor version
npm view @docengine/engine version
npm view @docengine/pdf-renderer version
npm view @docengine/field-date version
```

## After publish

In CoreEngine (pin `^0.1.0` once `0.1.0` is on npmjs; the registry may still be `0.0.107` until then):

```bash
npm run docengine:use-npm
npm install
npm --prefix ./crm-bff install
```

Maintainers iterating on DocEngine next to CoreEngine:

```bash
npm run docengine:use-local
npm install
npm --prefix ./crm-bff install
# … work …
npm run docengine:use-npm   # before committing CoreEngine package.json
```

## Notes

- Root `doc-engine` package is `"private": true` — only publish workspace packages under `packages/`.
- `prepublishOnly` builds a package when it is published. `npm ci` does not build workspaces, because they depend on each other's output. Run `npm run build:packages` first (engine, then the editor library, then field-date, then pdf-renderer). The editor library build skips `sf-entry.ts` and tests; those import `@docengine/field-date` and are typechecked after that package has been built.
- Tag the DocEngine repo (`v0.1.0`, or the version you published) so hosts can pin source history.
