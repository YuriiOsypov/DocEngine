# Security

DocEngine ships an editor, a PDF renderer, a local PDF HTTP service, an n8n node, and a Salesforce package. Report vulnerabilities privately. Please do not open a public GitHub issue for a security bug.

## Reporting

Use [GitHub private vulnerability reporting](https://github.com/YuriiOsypov/docEngine/security/advisories/new), or email [yurii.osypov@gmail.com](mailto:yurii.osypov@gmail.com).

Include the package or path, the version (npm version or git commit), and what an attacker can do. A proof of concept helps. You do not need to send a patch.

## Salesforce

The managed-package review notes live in [`integrations/salesforce/security-review`](./integrations/salesforce/security-review/README.md) and [`integrations/salesforce/SECURITY_REVIEW.md`](./integrations/salesforce/SECURITY_REVIEW.md). Those documents describe the AppExchange submission. They are not a substitute for this policy.

## pdf-service

`apps/pdf-service` listens on `127.0.0.1` unless `PDF_SERVICE_HOST` is set. It will not start on another address without `PDF_SERVICE_API_KEY`. Render requests are limited by body size, output size, worker heap, timeout, and a concurrency cap.

The Node PDF renderer does not request remote image URLs. HTML output may still contain an `<img src>` for the caller to load. Image downloads that do run on the server (browser-preview export) allow only public `https` hosts, re-check redirects, and cap the body at 8 MiB.

## Supported versions

Security fixes go to the current `0.1.x` line of `@docengine/editor`, `@docengine/engine`, `@docengine/pdf-renderer`, and `@docengine/field-date`, and to the current `n8n-nodes-docengine` release.
