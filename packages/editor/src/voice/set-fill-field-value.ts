import {
  findLiveFieldToken,
  syncFillComputedFields,
  updateFieldToken,
} from '../fields/inline-fields.js';
import {
  getNextEditableFillFieldToken,
  scrollFillFieldIntoView,
  setFillFieldFocus,
  shouldAdvanceFillFieldAfterPicker,
  FILL_FIELD_AUTO_ADVANCE_BOTTOM_INSET,
} from '../fields/fill-field-focus.js';

export type SetFillFieldValueOptions = {
  holder: HTMLElement;
  fieldId: string;
  value: unknown;
  getFieldSchemas?: (() => Record<string, any>) | Record<string, any>;
  getRegistry?: () => any;
  fieldValueStyle?: any;
  /** Persist into section fieldValues + recompute (preferred). */
  onUpdate?: (fieldId: string, value: unknown) => void;
  /** When true (default), advance focus to the next editable field. */
  advance?: boolean;
  token?: HTMLElement | null;
};

function resolveSchemas(getFieldSchemas: SetFillFieldValueOptions['getFieldSchemas']) {
  if (typeof getFieldSchemas === 'function') return getFieldSchemas() ?? {};
  if (getFieldSchemas && typeof getFieldSchemas === 'object') return getFieldSchemas;
  return {};
}

/**
 * Commit a fill-mode field value without opening a picker.
 * Mirrors pickFillFieldFromToken after the modal returns.
 */
export function setFillFieldValue(options: SetFillFieldValueOptions): {
  ok: boolean;
  token: HTMLElement | null;
  nextToken: HTMLElement | null;
} {
  const {
    holder,
    fieldId,
    value,
    getRegistry,
    fieldValueStyle,
    onUpdate,
    advance = true,
  } = options;

  const schemas = resolveSchemas(options.getFieldSchemas);
  const token =
    options.token?.isConnected
      ? options.token
      : findLiveFieldToken(fieldId, holder);

  if (!token) {
    return { ok: false, token: null, nextToken: null };
  }

  const placeholder = token.dataset.placeholder || schemas[fieldId]?.label || fieldId;
  const context = {
    getRegistry,
    fieldSchemas: schemas,
    fieldValueStyle,
    editorHolder: holder,
  };

  updateFieldToken(token, value, placeholder, context);

  if (typeof onUpdate === 'function') {
    onUpdate(fieldId, value);
  } else {
    // Best-effort: sync computed fields from DOM/local values.
    const sectionBody =
      token.closest?.('.document-section__body') ??
      holder.querySelector?.('.document-section__body') ??
      holder;
    const fieldValues: Record<string, unknown> = { [fieldId]: value };
    syncFillComputedFields(sectionBody, fieldValues, {
      getRegistry,
      fieldSchemas: schemas,
      fieldValueStyle,
      editorHolder: holder,
      changedFieldId: fieldId,
      preferLocal: fieldId,
    });
  }

  setFillFieldFocus(token, holder);

  let nextToken: HTMLElement | null = null;
  const schema = schemas[fieldId];
  if (advance && shouldAdvanceFillFieldAfterPicker(schema)) {
    nextToken = getNextEditableFillFieldToken(holder, token, schemas);
    if (nextToken) {
      setFillFieldFocus(nextToken, holder);
      scrollFillFieldIntoView(nextToken, {
        bottomInset: FILL_FIELD_AUTO_ADVANCE_BOTTOM_INSET,
      });
    }
  }

  return { ok: true, token, nextToken };
}
