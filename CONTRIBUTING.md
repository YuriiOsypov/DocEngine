# Contributing

Issues and pull requests are welcome. Security bugs go through [SECURITY.md](./SECURITY.md), not a public issue.

## Setup

Install with npm from the repository root. This repo does not use pnpm. `package-lock.json` is the lockfile.

```bash
npm ci
npm test
npm run typecheck
```

Node.js 24 matches CI. Node.js 24 or newer is required for local work that tracks CI.

```bash
npm run dev          # ophthalmology demo
npm run dev:primevue
npm run dev:pdf      # loopback PDF service
```

## Packages

`@docengine/editor`, `@docengine/engine`, `@docengine/pdf-renderer`, and `@docengine/field-date` share one version. It is `0.1.0` in this tree.

Internal dependencies use `^0.1.0`. That range accepts later `0.1` patches. Do not pin these packages back to `0.0.x`: `^0.0.107` matches only `0.0.107`, which is why every old release had to edit every range.

Publish steps are in [docs/PUBLISH.md](./docs/PUBLISH.md). The n8n community node has its own version and is published by the `Publish` GitHub Action.

## Changelog

Release notes belong on [GitHub Releases](https://github.com/YuriiOsypov/docEngine/releases). [CHANGELOG.md](./CHANGELOG.md) only records changes that are not yet in a release note.
