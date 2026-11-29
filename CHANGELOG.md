# Changelog

Release notes are published as [GitHub Releases](https://github.com/YuriiOsypov/docEngine/releases). npm still shows the last published version until the next publish. The badges in the README read that registry version.

## 0.1.0

- The shared packages moved from `0.0.x` to `0.1.0`. A dependency of `^0.1.0` accepts later patch releases. `^0.0.107` matched only `0.0.107`, so each release had to bump every internal range.
- npm is the only package manager for this repo. The unused pnpm lockfile and workspace file are gone.
- `pdf-service` will not listen off loopback without `PDF_SERVICE_API_KEY`. Server-side image fetches refuse private, loopback, and metadata hosts.
