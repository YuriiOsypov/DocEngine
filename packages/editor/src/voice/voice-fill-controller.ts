import { formatListItemLabel } from '../fields/manual-field-values.js';
import { findLiveFieldToken, readTokenValue } from '../fields/inline-fields.js';
import {
  collectEditableFillFieldTokens,
  getFocusedFillFieldToken,
  scrollFillFieldIntoView,
  setFillFieldFocus,
} from '../fields/fill-field-focus.js';
import {
  buildLabelMatchCandidates,
  matchSpokenFieldLabel,
} from './label-matcher.js';
import {
  resolveSpokenAnswer,
  type AnswerResolveResult,
  type AnswerResolverItem,
} from './answer-resolver.js';
import { flattenTreeToAnswerItems } from './tree-answer-items.js';
import { setFillFieldValue } from './set-fill-field-value.js';
import type { SpeechToTextAdapter, SpeechToTextStatus } from './speech-to-text.js';
import { createWebSpeechAdapter } from './speech-to-text.js';

export type VoiceFillPhase =
  | 'idle'
  | 'listeningNavigate'
  | 'listeningAnswer'
  | 'unsupported'
  | 'error';

export type VoiceFillOption = {
  id: string;
  label: string;
  selected?: boolean;
};

export type VoiceFillLanguageOption = {
  code: string;
  label: string;
};

/** STT languages offered in the Voice panel. */
export const VOICE_FILL_LANGUAGES: VoiceFillLanguageOption[] = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'es-ES', label: 'Español (España)' },
  { code: 'es-MX', label: 'Español (México)' },
  { code: 'es-US', label: 'Español (US)' },
  { code: 'uk-UA', label: 'Українська' },
];

const VOICE_FILL_LANG_STORAGE_KEY = 'docengine.voiceFill.lang';

export type VoiceFillSnapshot = {
  open: boolean;
  phase: VoiceFillPhase;
  listening: boolean;
  /**
   * Mic paused so the clinician can talk with the patient without dictation.
   * Panel stays open; field context is kept.
   */
  suspended: boolean;
  transcript: string;
  interimTranscript: string;
  focusedFieldId: string | null;
  focusedLabel: string | null;
  focusedSchemaType: string | null;
  /** True when the focused field accepts multiple values. */
  focusedMulti: boolean;
  /** Available catalog options for the focused choice/list field. */
  focusedOptions: VoiceFillOption[];
  /** Currently selected labels for a multi field. */
  selectedLabels: string[];
  /** Active speech-recognition language (BCP-47). */
  lang: string;
  /** Languages shown in the panel selector. */
  languages: VoiceFillLanguageOption[];
  lastResult: AnswerResolveResult | null;
  statusMessage: string;
  error: string | null;
};

export type VoiceFillControllerOptions = {
  holder: HTMLElement;
  getFieldSchemas: () => Record<string, any>;
  getRegistry?: () => any;
  getCatalogs?: () => {
    resolveSchemaItems?: (schema: any) => any[];
    resolveSchemaWithCode?: (schema: any) => boolean;
    resolveSchemaTree?: (schema: any) => any[];
  } | null;
  fieldValueStyle?: any;
  speechAdapter?: SpeechToTextAdapter | null;
  lang?: string;
  onUpdateField?: (fieldId: string, value: unknown) => void;
  onChange?: (snapshot: VoiceFillSnapshot) => void;
  onAfterCommit?: () => void | Promise<void>;
};

function resolveItems(
  schema: any,
  catalogs: ReturnType<NonNullable<VoiceFillControllerOptions['getCatalogs']>>,
  fieldSchemas: Record<string, any> = {},
  fieldId?: string | null,
) {
  if (!schema) return [];
  if (schema.listSource === 'remote' || schema.sourceCollection) {
    return [];
  }
  if (catalogs?.resolveSchemaItems) {
    const fromCatalog = catalogs.resolveSchemaItems(schema) ?? [];
    if (fromCatalog.length) return fromCatalog;
  }
  if (Array.isArray(schema.items) && schema.items.length) return schema.items;

  // Table cells: fall back to parent table cellItems / common list.
  if (fieldId) {
    const parts = String(fieldId).split('_');
    // Best-effort: find a table schema whose id is a prefix of this cell id.
    for (const [tableId, tableSchema] of Object.entries(fieldSchemas)) {
      if (tableSchema?.type !== 'table') continue;
      if (!String(fieldId).startsWith(`${tableId}_`)) continue;
      if (catalogs?.resolveSchemaItems && tableSchema.cellCommonListId) {
        const via = catalogs.resolveSchemaItems({
          commonListId: tableSchema.cellCommonListId,
        });
        if (via?.length) return via;
      }
      if (Array.isArray(tableSchema.cellItems) && tableSchema.cellItems.length) {
        return tableSchema.cellItems;
      }
      void parts;
    }
  }
  return [];
}

function resolveWithCode(
  schema: any,
  catalogs: ReturnType<NonNullable<VoiceFillControllerOptions['getCatalogs']>>,
) {
  if (catalogs?.resolveSchemaWithCode) return !!catalogs.resolveSchemaWithCode(schema);
  return !!schema?.withCode;
}

function isMultiValueField(schema: any): boolean {
  if (!schema) return false;
  if (schema.type === 'list') return schema.multi !== false;
  if (schema.type === 'choice') return !!schema.multi;
  if (schema.type === 'tree') return true;
  return false;
}

function normalizeSelectedLabels(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((v) => String(v ?? '').trim()).filter(Boolean);
  }
  const text = String(value ?? '').trim();
  return text ? [text] : [];
}

function readStoredVoiceLang(fallback = 'en-US'): string {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const stored = String(localStorage.getItem(VOICE_FILL_LANG_STORAGE_KEY) || '').trim();
    if (stored && VOICE_FILL_LANGUAGES.some((l) => l.code === stored)) return stored;
  } catch {
    // private mode / blocked storage
  }
  return fallback;
}

function writeStoredVoiceLang(code: string) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(VOICE_FILL_LANG_STORAGE_KEY, code);
  } catch {
    // ignore
  }
}

function resolveTree(
  schema: any,
  catalogs: ReturnType<NonNullable<VoiceFillControllerOptions['getCatalogs']>>,
) {
  if (!schema) return [];
  if (catalogs?.resolveSchemaTree) {
    const fromCatalog = catalogs.resolveSchemaTree(schema) ?? [];
    if (fromCatalog.length) return fromCatalog;
  }
  return Array.isArray(schema.tree) ? schema.tree : [];
}

function resolveAnswerItems(
  schema: any,
  catalogs: ReturnType<NonNullable<VoiceFillControllerOptions['getCatalogs']>>,
  fieldSchemas: Record<string, any>,
  fieldId: string | null,
): AnswerResolverItem[] {
  if (!schema) return [];
  if (schema.type === 'tree') {
    return flattenTreeToAnswerItems(resolveTree(schema, catalogs));
  }
  if (schema.type !== 'choice' && schema.type !== 'list') return [];
  const withCode = resolveWithCode(schema, catalogs);
  return resolveItems(schema, catalogs, fieldSchemas, fieldId).map(
    (item: any, index: number) => {
      const label = formatListItemLabel(item, withCode);
      return {
        id: String(item?.id ?? label ?? index),
        label: String(label ?? ''),
        code: item?.code,
      };
    },
  );
}

function optionsForSchema(
  schema: any,
  catalogs: ReturnType<NonNullable<VoiceFillControllerOptions['getCatalogs']>>,
  fieldSchemas: Record<string, any>,
  fieldId: string | null,
): VoiceFillOption[] {
  return resolveAnswerItems(schema, catalogs, fieldSchemas, fieldId)
    .map((item) => ({
      id: String(item.id ?? item.label),
      label: String(item.label ?? ''),
    }))
    .filter((o: VoiceFillOption) => !!o.label);
}

function resolveDisplayLabel(
  schema: any,
  token: HTMLElement | null | undefined,
  fieldId: string,
): string {
  const base = String(schema?.label ?? token?.dataset?.placeholder ?? fieldId);
  if (!token) return base;
  const row = token.closest?.('tr');
  if (!row) return base;
  // Prefer a non-field first cell (activity name) or the first text content in the row.
  const cells = [...(row.querySelectorAll?.('th, td') ?? [])] as HTMLElement[];
  for (const cell of cells) {
    if (cell.contains(token)) continue;
    const clone = cell.cloneNode(true) as HTMLElement;
    clone.querySelectorAll?.('.field-token')?.forEach((el) => el.remove());
    const text = String(clone.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text && text.toLowerCase() !== base.toLowerCase()) {
      return `${text} — ${base}`;
    }
  }
  return base;
}

export function createVoiceFillController(options: VoiceFillControllerOptions) {
  const speech = options.speechAdapter ?? createWebSpeechAdapter();
  let open = false;
  let phase: VoiceFillPhase = 'idle';
  let transcript = '';
  let interimTranscript = '';
  let focusedFieldId: string | null = null;
  let focusedLabel: string | null = null;
  let focusedSchemaType: string | null = null;
  let focusedMulti = false;
  let focusedOptions: VoiceFillOption[] = [];
  let selectedLabels: string[] = [];
  let lastResult: AnswerResolveResult | null = null;
  let statusMessage = '';
  let error: string | null = null;
  let listening = false;
  let suspended = false;
  const initialLang =
    options.lang && VOICE_FILL_LANGUAGES.some((l) => l.code === options.lang)
      ? options.lang
      : readStoredVoiceLang(options.lang || 'en-US');
  let lang = initialLang;

  function emit() {
    options.onChange?.(getSnapshot());
  }

  function getSchemas() {
    return options.getFieldSchemas?.() ?? {};
  }

  function readSelectedLabels(fieldId: string, token?: HTMLElement | null): string[] {
    const live =
      token?.isConnected && token.dataset?.fieldId === fieldId
        ? token
        : findLiveFieldToken(fieldId, options.holder);
    if (!live) return [];
    return normalizeSelectedLabels(readTokenValue(live));
  }

  function getSnapshot(): VoiceFillSnapshot {
    const optionsWithSelection = focusedOptions.map((opt) => ({
      ...opt,
      selected: selectedLabels.includes(opt.label),
    }));
    return {
      open,
      phase,
      listening,
      suspended,
      transcript,
      interimTranscript,
      focusedFieldId,
      focusedLabel,
      focusedSchemaType,
      focusedMulti,
      focusedOptions: optionsWithSelection,
      selectedLabels: [...selectedLabels],
      lang,
      languages: VOICE_FILL_LANGUAGES,
      lastResult,
      statusMessage,
      error,
    };
  }

  function syncFocusedMeta(fieldId: string, token?: HTMLElement | null) {
    const schemas = getSchemas();
    const schema = schemas[fieldId];
    const catalogs = options.getCatalogs?.() ?? null;
    focusedFieldId = fieldId;
    focusedSchemaType = schema?.type ? String(schema.type) : null;
    focusedMulti = isMultiValueField(schema);
    focusedLabel = resolveDisplayLabel(schema, token, fieldId);
    focusedOptions = optionsForSchema(schema, catalogs, schemas, fieldId);
    selectedLabels = readSelectedLabels(fieldId, token);
  }

  /** Re-apply canvas focus ring after save/DOM refresh. */
  function restoreCanvasFocus() {
    if (!focusedFieldId) return;
    const live = findLiveFieldToken(focusedFieldId, options.holder);
    if (!live) return;
    setFillFieldFocus(live, options.holder);
    scrollFillFieldIntoView(live);
    focusedLabel = resolveDisplayLabel(getSchemas()[focusedFieldId], live, focusedFieldId);
  }

  function focusField(fieldId: string, token?: HTMLElement | null) {
    const schemas = getSchemas();
    const live =
      token?.isConnected
        ? token
        : collectEditableFillFieldTokens(options.holder, schemas).find(
            (t: HTMLElement) => t.dataset.fieldId === fieldId,
          ) ?? null;
    if (!live) return false;
    lastResult = null;
    transcript = '';
    interimTranscript = '';
    syncFocusedMeta(fieldId, live);
    setFillFieldFocus(live, options.holder);
    scrollFillFieldIntoView(live);
    phase = 'listeningAnswer';
    statusMessage = suspended
      ? `Paused on: ${focusedLabel}. Resume when ready.`
      : `Answer: ${focusedLabel}`;
    emit();
    return true;
  }

  function commitValue(fieldId: string, value: unknown, display: string) {
    const schemas = getSchemas();
    const schema = schemas[fieldId];
    const multi = isMultiValueField(schema);
    // Single-value types advance; multi stays so more values can be toggled.
    const shouldAdvance = !multi;

    const result = setFillFieldValue({
      holder: options.holder,
      fieldId,
      value,
      getFieldSchemas: schemas,
      getRegistry: options.getRegistry,
      fieldValueStyle: options.fieldValueStyle,
      onUpdate: options.onUpdateField,
      advance: shouldAdvance,
    });
    if (!result.ok) {
      statusMessage = 'Could not update field.';
      emit();
      return false;
    }

    transcript = '';
    interimTranscript = '';
    lastResult = null;

    if (shouldAdvance && result.nextToken?.dataset?.fieldId) {
      const nextId = String(result.nextToken.dataset.fieldId);
      syncFocusedMeta(nextId, result.nextToken);
      phase = 'listeningAnswer';
      statusMessage = `Filled ${display}. Next: ${focusedLabel}`;
    } else if (shouldAdvance) {
      focusedFieldId = null;
      focusedLabel = null;
      focusedSchemaType = null;
      focusedMulti = false;
      focusedOptions = [];
      selectedLabels = [];
      phase = 'listeningNavigate';
      statusMessage = `Filled ${display}. Say or click a field.`;
    } else {
      // Multi-list: keep focus; refresh selected chips from committed value.
      syncFocusedMeta(fieldId, result.token);
      phase = 'listeningAnswer';
      const count = selectedLabels.length;
      statusMessage =
        count === 0
          ? 'No values selected. Click options to select.'
          : `Selected (${count}): ${selectedLabels.join('; ')}. Click more, or the next field.`;
    }
    emit();
    void Promise.resolve(options.onAfterCommit?.()).then(() => {
      restoreCanvasFocus();
      if (focusedFieldId) {
        syncFocusedMeta(
          focusedFieldId,
          findLiveFieldToken(focusedFieldId, options.holder),
        );
      }
      emit();
    });
    return true;
  }

  /** Toggle/set labels for a multi field, or set a single choice value. */
  function applyOptionLabels(labels: string[], mode: 'replace' | 'toggle' | 'merge') {
    if (!focusedFieldId) return false;
    const schemas = getSchemas();
    const schema = schemas[focusedFieldId];
    if (!schema) return false;

    const multi = isMultiValueField(schema);
    let nextLabels: string[];

    if (!multi) {
      nextLabels = labels.slice(0, 1);
      const value = nextLabels[0] ?? '';
      return commitValue(focusedFieldId, value, value || '(empty)');
    }

    const current = readSelectedLabels(focusedFieldId);
    if (mode === 'replace') {
      nextLabels = [...labels];
    } else if (mode === 'toggle') {
      nextLabels = [...current];
      for (const label of labels) {
        const idx = nextLabels.indexOf(label);
        if (idx >= 0) nextLabels.splice(idx, 1);
        else nextLabels.push(label);
      }
    } else {
      // merge: add missing labels
      nextLabels = [...current];
      for (const label of labels) {
        if (!nextLabels.includes(label)) nextLabels.push(label);
      }
    }

    const display = nextLabels.length ? nextLabels.join('; ') : '(empty)';
    return commitValue(focusedFieldId, nextLabels, display);
  }

  function handleNavigateTranscript(finalText: string) {
    const schemas = getSchemas();
    const tokens = collectEditableFillFieldTokens(options.holder, schemas);
    const candidates = buildLabelMatchCandidates(tokens, schemas);
    const match = matchSpokenFieldLabel(finalText, candidates);
    if (!match) {
      statusMessage = `No field matched “${finalText}”. Say a field label or click one.`;
      emit();
      return;
    }
    focusField(match.fieldId, match.token as HTMLElement | null);
  }

  function handleAnswerTranscript(finalText: string) {
    if (!focusedFieldId) {
      handleNavigateTranscript(finalText);
      return;
    }
    const schemas = getSchemas();
    const schema = schemas[focusedFieldId];
    if (!schema) {
      statusMessage = 'Focused field schema missing.';
      emit();
      return;
    }
    const catalogs = options.getCatalogs?.() ?? null;
    const items = resolveAnswerItems(schema, catalogs, schemas, focusedFieldId);
    const withCode = resolveWithCode(schema, catalogs);
    const result = resolveSpokenAnswer(finalText, {
      schemaType: schema.type,
      multi: isMultiValueField(schema),
      allowManualEdit: !!schema.allowManualEdit,
      withCode,
      items,
    });
    lastResult = result;
    transcript = finalText;
    interimTranscript = '';

    if (result.status === 'unmatched' || result.status === 'unsupported') {
      statusMessage = result.message || 'Could not match answer — try again.';
      phase = 'listeningAnswer';
      emit();
      return;
    }

    const multi = isMultiValueField(schema);
    if (multi) {
      const matched = result.matchedLabels?.length
        ? result.matchedLabels
        : normalizeSelectedLabels(result.value);
      // Free-text extras from allowManualEdit are appended via merge of full value.
      if (result.freeText?.length) {
        applyOptionLabels([...matched, ...result.freeText], 'merge');
      } else {
        applyOptionLabels(matched, 'merge');
      }
      return;
    }

    commitValue(focusedFieldId, result.value, result.display);
  }

  function onSpeechResult(result: { transcript: string; isFinal: boolean }) {
    if (!open || suspended) return;
    const text = String(result.transcript || '').trim();
    if (!text) return;
    if (!result.isFinal) {
      interimTranscript = text;
      emit();
      return;
    }
    interimTranscript = '';
    transcript = text;
    if (phase === 'listeningAnswer' && focusedFieldId) {
      handleAnswerTranscript(text);
      return;
    }
    handleNavigateTranscript(text);
  }

  speech.setHandlers({
    onResult: onSpeechResult,
    onStatus: (status: SpeechToTextStatus, detail?: string) => {
      listening = status === 'listening';
      if (status === 'unsupported') {
        phase = 'unsupported';
        error = detail || 'Speech recognition is not supported in this browser.';
        statusMessage = error;
      } else if (status === 'error') {
        // Ignore abort noise while intentionally paused for patient talk.
        if (suspended && (detail === 'aborted' || !detail)) {
          listening = false;
          emit();
          return;
        }
        error = detail || 'Speech recognition error';
        statusMessage = error;
        if (phase !== 'listeningAnswer' && phase !== 'listeningNavigate') {
          phase = 'error';
        }
      }
      emit();
    },
    onError: (message) => {
      if (message === 'unsupported') return;
      if (suspended && message === 'aborted') return;
      error = message;
      emit();
    },
  });

  function startListening() {
    if (!open || suspended || !speech.supported) return;
    error = null;
    speech.start({
      lang,
      continuous: true,
      interimResults: true,
    });
  }

  function stopListening() {
    speech.abort();
    listening = false;
  }

  return {
    getSnapshot,
    isOpen: () => open,
    getPhase: () => phase,
    getLanguage: () => lang,
    restoreCanvasFocus,

    /** Change STT language and restart the mic if the panel is open and active. */
    setLanguage(nextLang: string) {
      const code = String(nextLang || '').trim();
      if (!code || code === lang) return false;
      if (!VOICE_FILL_LANGUAGES.some((l) => l.code === code)) return false;
      lang = code;
      writeStoredVoiceLang(code);
      const label =
        VOICE_FILL_LANGUAGES.find((l) => l.code === code)?.label ?? code;
      statusMessage = suspended
        ? `Language: ${label} (paused)`
        : `Language: ${label}`;
      if (open && speech.supported && !suspended) {
        speech.abort();
        listening = false;
        startListening();
      }
      emit();
      return true;
    },

    openPanel() {
      open = true;
      suspended = false;
      phase = speech.supported ? 'listeningNavigate' : 'unsupported';
      statusMessage = speech.supported
        ? 'Say a field label, or click a field on the document.'
        : 'Speech recognition is not supported in this browser.';
      error = speech.supported ? null : statusMessage;
      lastResult = null;
      focusedFieldId = null;
      focusedLabel = null;
      focusedSchemaType = null;
      focusedMulti = false;
      focusedOptions = [];
      selectedLabels = [];
      transcript = '';
      interimTranscript = '';

      // Resume the canvas-selected field instead of forcing navigate mode.
      const current = getFocusedFillFieldToken(options.holder) as HTMLElement | null;
      const currentId = current?.dataset?.fieldId
        ? String(current.dataset.fieldId)
        : '';
      if (speech.supported && currentId && focusField(currentId, current)) {
        startListening();
        return;
      }

      emit();
      startListening();
    },

    closePanel() {
      open = false;
      suspended = false;
      stopListening();
      phase = 'idle';
      lastResult = null;
      focusedFieldId = null;
      focusedLabel = null;
      focusedSchemaType = null;
      focusedMulti = false;
      focusedOptions = [];
      selectedLabels = [];
      transcript = '';
      interimTranscript = '';
      statusMessage = '';
      error = null;
      emit();
    },

    togglePanel() {
      if (open) this.closePanel();
      else this.openPanel();
    },

    isSuspended: () => suspended,

    /** Pause the mic so the doctor can talk with the patient. */
    suspend() {
      if (!open || suspended) return false;
      suspended = true;
      transcript = '';
      interimTranscript = '';
      stopListening();
      statusMessage = 'Paused — talk with the patient, then resume.';
      emit();
      return true;
    },

    /** Resume listening after a patient conversation pause. */
    resume() {
      if (!open || !suspended) return false;
      suspended = false;
      statusMessage = focusedFieldId
        ? `Answer: ${focusedLabel}`
        : 'Say a field label, or click a field on the document.';
      emit();
      startListening();
      return true;
    },

    toggleSuspend() {
      if (!open) return false;
      return suspended ? this.resume() : this.suspend();
    },

    selectQuestion(fieldId: string, token?: HTMLElement | null) {
      if (!open) this.openPanel();
      if (focusField(fieldId, token ?? null)) {
        if (!suspended) startListening();
      }
    },

    /**
     * Click an option in the panel.
     * Multi fields toggle the value; single-choice fields set and advance.
     */
    selectOption(label: string) {
      if (!open || !focusedFieldId) return false;
      const schemas = getSchemas();
      const schema = schemas[focusedFieldId];
      if (isMultiValueField(schema)) {
        return applyOptionLabels([label], 'toggle');
      }
      handleAnswerTranscript(label);
      return true;
    },

    ingestTranscript(text: string, isFinal = true) {
      onSpeechResult({ transcript: text, isFinal });
    },

    refresh() {
      if (focusedFieldId) {
        const live = findLiveFieldToken(focusedFieldId, options.holder);
        syncFocusedMeta(focusedFieldId, live);
        restoreCanvasFocus();
      }
      emit();
    },

    destroy() {
      this.closePanel();
      speech.destroy();
    },
  };
}

export type VoiceFillController = ReturnType<typeof createVoiceFillController>;
