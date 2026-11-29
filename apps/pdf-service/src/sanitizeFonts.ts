/**
 * Accept only preset / defaultFont names. Drop `families` so callers cannot
 * pass filesystem paths into pdfmake's Node font loader.
 */

const PRESET_NAMES = new Set(['dejavu', 'inter', 'roboto']);

export type SafePdfFonts = {
  preset?: string;
  defaultFont?: string;
};

function asNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

export function sanitizeFonts(raw: unknown): SafePdfFonts | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const input = raw as Record<string, unknown>;
  const presetRaw = asNonEmptyString(input.preset);
  const defaultFont = asNonEmptyString(input.defaultFont);

  const preset =
    presetRaw && PRESET_NAMES.has(presetRaw.toLowerCase()) ? presetRaw : undefined;

  if (!preset && !defaultFont) return undefined;
  return {
    ...(preset ? { preset } : {}),
    ...(defaultFont ? { defaultFont } : {}),
  };
}
