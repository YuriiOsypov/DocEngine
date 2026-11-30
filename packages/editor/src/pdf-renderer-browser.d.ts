/**
 * Ambient types for the browser PDF entry.
 * Declared here so @docengine/editor can typecheck/build before
 * @docengine/pdf-renderer (circular workspace dependency).
 */
declare module '@docengine/pdf-renderer/browser' {
  export function generateDocumentPdfBlob(
    doc: unknown,
    options?: Record<string, unknown>,
  ): Promise<Blob>;
}
