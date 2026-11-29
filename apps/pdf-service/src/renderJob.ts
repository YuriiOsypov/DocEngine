export type PdfRenderOptions = {
  pageSetup?: unknown;
  fonts?: unknown;
  fieldValueStyle?: unknown;
  fieldHighlight?: unknown;
  hideEmptyValues?: boolean;
};

export type RenderJob =
  | { op: 'document-pdf'; doc: Record<string, unknown>; options: PdfRenderOptions }
  | {
      op: 'template-pdf';
      input: PdfRenderOptions & { template: unknown; document: unknown };
    }
  | {
      op: 'template-html';
      input: {
        template: unknown;
        document: unknown;
        pageSetup?: unknown;
        fieldValueStyle?: unknown;
        fieldHighlight?: unknown;
        fullDocument?: boolean;
        cssOverride?: string;
      };
    };

export type RenderOutput = {
  contentType: string;
  filename: string;
  body: Buffer;
};

/** Failure whose `message` is safe for clients. `detail` is for server logs only. */
export class RenderFailed extends Error {
  readonly detail: string;

  constructor(detail: string) {
    super('PDF generation failed.');
    this.name = 'RenderFailed';
    this.detail = detail;
  }
}
