import { formatListItemLabel } from '../fields/manual-field-values.js';
import {
  bestSpeechSimilarity,
  expandOptionSpeechAliases,
  normalizeSpeechText,
  speechSimilarity,
  splitBilingualLabel,
} from './normalize-speech.js';

export type AnswerResolverItem = {
  id?: string;
  label: string;
  code?: string;
  /** Extra spoken phrases (e.g. tree leaf-only labels). */
  aliases?: string[];
};

export type AnswerResolveStatus =
  | 'matched'
  | 'negation'
  | 'manual'
  | 'mixed'
  | 'unmatched'
  | 'unsupported';

export type AnswerResolveResult = {
  status: AnswerResolveStatus;
  /** Value shape matching fill pickers (labels for choice/list). */
  value: unknown;
  display: string;
  matchedLabels: string[];
  freeText: string[];
  confidence: number;
  message?: string;
};

export type AnswerResolveOptions = {
  schemaType: string;
  multi?: boolean;
  allowManualEdit?: boolean;
  withCode?: boolean;
  items?: AnswerResolverItem[];
  minScore?: number;
};

const DEFAULT_MIN_SCORE = 0.58;

const NEGATION_PHRASES = [
  'no',
  'none',
  'nothing',
  'no allergy',
  'no allergies',
  'no known allergies',
  'nka',
  'nkda',
  'denies',
  'deny',
  'negative',
  'nada',
  'ninguno',
  'ninguna',
  'ningunas',
  'sin alergia',
  'sin alergias',
  'no hay',
  'no tiene',
];

const NONE_OPTION_HINTS = [
  'none',
  'nka',
  'nkda',
  'no known',
  'no allergy',
  'no allergies',
  'ninguna',
  'ninguno',
  'nada',
  'sin alergia',
];

const LOGICAL_TRUE = [
  'yes',
  'true',
  'si',
  'sí',
  'affirmative',
  'correct',
  'positive',
  'yep',
  'yeah',
];
const LOGICAL_FALSE = ['no', 'false', 'negative', 'nope', 'not'];

function itemDisplayLabel(item: AnswerResolverItem, withCode = false): string {
  return formatListItemLabel(item, withCode);
}

function itemPhrases(item: AnswerResolverItem, withCode = false): string[] {
  const phrases = new Set<string>();
  for (const part of splitBilingualLabel(item.label)) {
    phrases.add(part);
    for (const alias of expandOptionSpeechAliases(part)) phrases.add(alias);
  }
  if (item.code) {
    phrases.add(String(item.code));
    for (const alias of expandOptionSpeechAliases(item.code)) phrases.add(alias);
  }
  for (const alias of item.aliases ?? []) {
    const text = String(alias ?? '').trim();
    if (!text) continue;
    phrases.add(text);
    for (const spoken of expandOptionSpeechAliases(text)) phrases.add(spoken);
  }
  const display = itemDisplayLabel(item, withCode);
  phrases.add(display);
  for (const alias of expandOptionSpeechAliases(display)) phrases.add(alias);
  if (item.id) phrases.add(String(item.id).replace(/_/g, ' '));
  return [...phrases];
}

function isListLikeSchema(schemaType: string) {
  return schemaType === 'choice' || schemaType === 'list' || schemaType === 'tree';
}

function spokenAnswerVariants(fragment: string): string[] {
  const variants = new Set<string>();
  const raw = String(fragment || '').trim();
  if (!raw) return [];
  variants.add(raw);
  for (const alias of expandOptionSpeechAliases(raw)) variants.add(alias);
  return [...variants];
}

function isNegation(transcript: string): boolean {
  const norm = normalizeSpeechText(transcript);
  if (!norm) return false;
  if (NEGATION_PHRASES.some((p) => normalizeSpeechText(p) === norm)) return true;
  // "no X" / "denies X" when short
  if (/^(no|denies|deny|sin)\b/.test(norm) && norm.split(' ').length <= 4) return true;
  return false;
}

function findNoneOption(
  items: AnswerResolverItem[],
  withCode: boolean,
): AnswerResolverItem | null {
  for (const item of items) {
    const phrases = itemPhrases(item, withCode).map(normalizeSpeechText);
    if (phrases.some((p) => NONE_OPTION_HINTS.some((h) => p.includes(normalizeSpeechText(h))))) {
      return item;
    }
  }
  return null;
}

function splitAnswerFragments(transcript: string): string[] {
  return String(transcript || '')
    .split(/\s*(?:,|;|\band\b|\by\b|\be\b)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

function matchFragmentToItems(
  fragment: string,
  items: AnswerResolverItem[],
  withCode: boolean,
  minScore: number,
): { item: AnswerResolverItem; label: string; score: number } | null {
  let best: { item: AnswerResolverItem; label: string; score: number } | null = null;
  const spokenVariants = spokenAnswerVariants(fragment);
  for (const item of items) {
    const label = itemDisplayLabel(item, withCode);
    const phrases = itemPhrases(item, withCode);
    let score = 0;
    for (const variant of spokenVariants) {
      score = Math.max(score, bestSpeechSimilarity(variant, phrases));
    }
    if (score < minScore) continue;
    if (!best || score > best.score) best = { item, label, score };
  }
  return best;
}

function displayForValue(value: unknown): string {
  if (value == null || value === '') return '(empty)';
  if (Array.isArray(value)) {
    if (!value.length) return '(empty)';
    return value.map(String).join('; ');
  }
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

/**
 * Resolve a spoken answer against one field's schema/options.
 */
export function resolveSpokenAnswer(
  transcript: unknown,
  options: AnswerResolveOptions,
): AnswerResolveResult {
  const spoken = String(transcript ?? '').trim();
  const schemaType = options.schemaType || 'text';
  const minScore = options.minScore ?? DEFAULT_MIN_SCORE;
  const items = Array.isArray(options.items) ? options.items : [];
  const withCode = !!options.withCode;
  const allowManualEdit = !!options.allowManualEdit;
  const multi =
    options.multi ?? (schemaType === 'list' || schemaType === 'tree');

  if (!spoken) {
    return {
      status: 'unmatched',
      value:
        multi || schemaType === 'list' || schemaType === 'tree'
          ? []
          : schemaType === 'logical'
            ? null
            : '',
      display: '(empty)',
      matchedLabels: [],
      freeText: [],
      confidence: 0,
      message: 'Empty answer',
    };
  }

  if (schemaType === 'logical') {
    const norm = normalizeSpeechText(spoken);
    if (LOGICAL_TRUE.some((p) => speechSimilarity(norm, p) >= 0.85)) {
      return {
        status: 'matched',
        value: true,
        display: 'Yes',
        matchedLabels: ['Yes'],
        freeText: [],
        confidence: 0.95,
      };
    }
    if (LOGICAL_FALSE.some((p) => speechSimilarity(norm, p) >= 0.85) || isNegation(spoken)) {
      return {
        status: 'matched',
        value: false,
        display: 'No',
        matchedLabels: ['No'],
        freeText: [],
        confidence: 0.95,
      };
    }
    return {
      status: 'unmatched',
      value: null,
      display: '(empty)',
      matchedLabels: [],
      freeText: [],
      confidence: 0,
      message: 'Say yes or no',
    };
  }

  if (schemaType === 'text' || schemaType === 'integer' || schemaType === 'barcode') {
    return {
      status: 'matched',
      value: spoken,
      display: spoken,
      matchedLabels: [],
      freeText: [spoken],
      confidence: 0.7,
    };
  }

  if (!isListLikeSchema(schemaType)) {
    // MVP: navigate ok; answer as plain text only when manually editable, else unmatched.
    if (allowManualEdit) {
      return {
        status: 'manual',
        value: multi ? [spoken] : spoken,
        display: spoken,
        matchedLabels: [],
        freeText: [spoken],
        confidence: 0.55,
        message: `Filled as text (${schemaType})`,
      };
    }
    return {
      status: 'unsupported',
      value: multi ? [] : '',
      display: '(empty)',
      matchedLabels: [],
      freeText: [],
      confidence: 0,
      message: `Voice answer not supported for ${schemaType} yet`,
    };
  }

  if (isNegation(spoken)) {
    const noneItem = findNoneOption(items, withCode);
    if (noneItem) {
      const label = itemDisplayLabel(noneItem, withCode);
      const value = multi ? [label] : label;
      return {
        status: 'negation',
        value,
        display: displayForValue(value),
        matchedLabels: [label],
        freeText: [],
        confidence: 0.9,
      };
    }
    const emptyValue = multi ? [] : '';
    return {
      status: 'negation',
      value: emptyValue,
      display: displayForValue(emptyValue),
      matchedLabels: [],
      freeText: [],
      confidence: 0.85,
      message: 'Interpreted as none / empty',
    };
  }

  if (!items.length) {
    if (allowManualEdit) {
      const value = multi ? splitAnswerFragments(spoken) : spoken;
      return {
        status: 'manual',
        value,
        display: displayForValue(value),
        matchedLabels: [],
        freeText: Array.isArray(value) ? value : [String(value)],
        confidence: 0.6,
      };
    }
    return {
      status: 'unmatched',
      value: multi ? [] : '',
      display: '(empty)',
      matchedLabels: [],
      freeText: [],
      confidence: 0,
      message: 'No options available for this field',
    };
  }

  const fragments = multi ? splitAnswerFragments(spoken) : [spoken];
  const matchedLabels: string[] = [];
  const freeText: string[] = [];
  let scoreSum = 0;
  let scoreCount = 0;

  for (const fragment of fragments) {
    const hit = matchFragmentToItems(fragment, items, withCode, minScore);
    if (hit) {
      if (!matchedLabels.includes(hit.label)) matchedLabels.push(hit.label);
      scoreSum += hit.score;
      scoreCount += 1;
    } else if (allowManualEdit) {
      freeText.push(fragment);
    } else {
      // Keep trying whole-transcript match once for single-select.
      freeText.push(fragment);
    }
  }

  // Whole-phrase fallback for choice when fragments failed.
  if (!matchedLabels.length && !multi) {
    const hit = matchFragmentToItems(spoken, items, withCode, minScore);
    if (hit) {
      matchedLabels.push(hit.label);
      freeText.length = 0;
      scoreSum = hit.score;
      scoreCount = 1;
    }
  }

  const unmatchedFree = allowManualEdit
    ? freeText
    : freeText.filter(() => false);

  if (!allowManualEdit && freeText.length && !matchedLabels.length) {
    return {
      status: 'unmatched',
      value: multi ? [] : '',
      display: '(empty)',
      matchedLabels: [],
      freeText: [],
      confidence: 0,
      message: 'Not in list — please pick an option',
    };
  }

  if (!allowManualEdit && freeText.length && matchedLabels.length) {
    // Drop unknown fragments when not extensible.
  }

  const value = multi
    ? [...matchedLabels, ...(allowManualEdit ? unmatchedFree : [])]
    : matchedLabels[0] ?? (allowManualEdit ? unmatchedFree[0] ?? '' : '');

  if (
    (Array.isArray(value) && value.length === 0) ||
    value === '' ||
    value == null
  ) {
    return {
      status: 'unmatched',
      value: multi ? [] : '',
      display: '(empty)',
      matchedLabels: [],
      freeText: [],
      confidence: 0,
      message: 'Not in list — please pick an option',
    };
  }

  const confidence = scoreCount ? scoreSum / scoreCount : allowManualEdit ? 0.55 : 0;
  let status: AnswerResolveStatus = 'matched';
  if (matchedLabels.length && unmatchedFree.length) status = 'mixed';
  else if (!matchedLabels.length && unmatchedFree.length) status = 'manual';

  return {
    status,
    value,
    display: displayForValue(value),
    matchedLabels,
    freeText: unmatchedFree,
    confidence,
  };
}
