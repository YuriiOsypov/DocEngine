import {
  bestSpeechSimilarity,
  normalizeSpeechText,
  splitBilingualLabel,
} from './normalize-speech.js';

export type LabelMatchCandidate = {
  fieldId: string;
  label: string;
  name?: string;
  token?: HTMLElement | null;
};

export type LabelMatchResult = {
  fieldId: string;
  label: string;
  score: number;
  token?: HTMLElement | null;
};

const DEFAULT_MIN_SCORE = 0.55;

function candidatePhrases(entry: LabelMatchCandidate): string[] {
  const phrases = new Set<string>();
  for (const part of splitBilingualLabel(entry.label)) phrases.add(part);
  const name = String(entry.name ?? '').trim();
  if (name) {
    for (const part of splitBilingualLabel(name)) phrases.add(part);
  }
  // Also match bare field id tokens when spoken like "child_name".
  const id = String(entry.fieldId ?? '').trim();
  if (id) phrases.add(id.replace(/_/g, ' '));
  return [...phrases];
}

/**
 * Match a spoken field name against editable fill-field candidates (EN/ES aware).
 */
export function matchSpokenFieldLabel(
  transcript: unknown,
  candidates: LabelMatchCandidate[],
  options: { minScore?: number } = {},
): LabelMatchResult | null {
  const spoken = normalizeSpeechText(transcript);
  if (!spoken || !candidates?.length) return null;

  const minScore = options.minScore ?? DEFAULT_MIN_SCORE;
  let best: LabelMatchResult | null = null;

  for (const entry of candidates) {
    if (!entry?.fieldId) continue;
    const score = bestSpeechSimilarity(spoken, candidatePhrases(entry));
    if (score < minScore) continue;
    if (!best || score > best.score) {
      best = {
        fieldId: entry.fieldId,
        label: entry.label || entry.name || entry.fieldId,
        score,
        token: entry.token ?? null,
      };
    }
  }

  return best;
}

/**
 * Build matcher candidates from editable fill tokens + field schemas.
 */
export function buildLabelMatchCandidates(
  tokens: ArrayLike<HTMLElement | null | undefined>,
  fieldSchemas: Record<string, any> = {},
): LabelMatchCandidate[] {
  const out: LabelMatchCandidate[] = [];
  for (const token of tokens as HTMLElement[]) {
    if (!token?.dataset?.fieldId) continue;
    const fieldId = String(token.dataset.fieldId);
    const schema = fieldSchemas[fieldId];
    const label =
      String(schema?.label ?? token.dataset.placeholder ?? fieldId).trim() || fieldId;
    const name = String(schema?.name ?? '').trim() || undefined;
    out.push({ fieldId, label, name, token });
  }
  return out;
}
