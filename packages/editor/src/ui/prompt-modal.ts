import { wireModalEscape } from './wire-modal-escape.js';

export type PromptModalOpenOptions = {
  title: string;
  message?: string;
  label?: string;
  initialValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** When true, only OK/Cancel — no text field. */
  confirmOnly?: boolean;
  /** Return an error message to keep the dialog open, or null/empty to accept. */
  validate?: (value: string) => string | null | undefined;
};

/**
 * Compact designer dialog for a single text question or yes/no confirm.
 */
export function createPromptModal() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.hidden = true;

  overlay.innerHTML = `
    <div class="modal modal--prompt" role="dialog" aria-modal="true" aria-labelledby="docengine-prompt-title">
      <div class="modal__header">
        <span data-role="title" id="docengine-prompt-title">Prompt</span>
      </div>
      <div class="modal__body">
        <p class="modal__hint" data-role="message" hidden></p>
        <label class="schema-form__row" data-role="field">
          <span data-role="field-label">Name</span>
          <input type="text" class="modal__input" data-role="input" autocomplete="off" />
        </label>
        <p class="modal__error" data-role="error" hidden></p>
      </div>
      <div class="modal__footer">
        <button type="button" class="btn btn-primary" data-action="ok">OK</button>
        <button type="button" class="btn" data-action="cancel">Cancel</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const titleEl = overlay.querySelector('[data-role="title"]') as HTMLElement;
  const messageEl = overlay.querySelector('[data-role="message"]') as HTMLElement;
  const fieldEl = overlay.querySelector('[data-role="field"]') as HTMLElement;
  const fieldLabelEl = overlay.querySelector('[data-role="field-label"]') as HTMLElement;
  const inputEl = overlay.querySelector('[data-role="input"]') as HTMLInputElement;
  const errorEl = overlay.querySelector('[data-role="error"]') as HTMLElement;
  const btnOk = overlay.querySelector('[data-action="ok"]') as HTMLButtonElement;
  const btnCancel = overlay.querySelector('[data-action="cancel"]') as HTMLButtonElement;

  let resolvePromise: ((value: string | null) => void) | null = null;
  let validateFn: PromptModalOpenOptions['validate'] | null = null;

  function showError(message: string) {
    if (message) {
      errorEl.textContent = message;
      errorEl.hidden = false;
    } else {
      errorEl.textContent = '';
      errorEl.hidden = true;
    }
  }

  function close(value: string | null) {
    overlay.hidden = true;
    showError('');
    const resolve = resolvePromise;
    resolvePromise = null;
    validateFn = null;
    resolve?.(value);
  }

  function submit() {
    if (fieldEl.hidden) {
      close('ok');
      return;
    }
    const value = inputEl.value.trim();
    const error = validateFn?.(value);
    if (error) {
      showError(error);
      focusInput(true);
      return;
    }
    if (!value) {
      showError('Enter a name.');
      focusInput(false);
      return;
    }
    close(value);
  }

  function focusInput(selectAll: boolean) {
    inputEl.focus?.();
    if (selectAll && typeof inputEl.select === 'function') {
      inputEl.select();
    }
  }

  function open(options: PromptModalOpenOptions): Promise<string | null> {
    return new Promise((resolve) => {
      resolvePromise = resolve;
      validateFn = options.validate ?? null;

      titleEl.textContent = options.title || 'Prompt';
      btnOk.textContent = options.confirmLabel || 'OK';
      btnCancel.textContent = options.cancelLabel || 'Cancel';

      if (options.message) {
        messageEl.textContent = options.message;
        messageEl.hidden = false;
      } else {
        messageEl.textContent = '';
        messageEl.hidden = true;
      }

      const confirmOnly = !!options.confirmOnly;
      fieldEl.hidden = confirmOnly;
      if (!confirmOnly) {
        fieldLabelEl.textContent = options.label || 'Name';
        inputEl.value = options.initialValue ?? '';
        inputEl.placeholder = options.placeholder ?? '';
      } else {
        inputEl.value = '';
      }

      showError('');
      overlay.hidden = false;

      requestAnimationFrame(() => {
        if (overlay.hidden) return;
        if (confirmOnly) {
          btnOk.focus?.();
        } else {
          focusInput(true);
        }
      });
    });
  }

  btnOk.addEventListener('click', () => submit());
  btnCancel.addEventListener('click', () => close(null));
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close(null);
  });
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    }
  });
  wireModalEscape(overlay, () => close(null));

  return { open, element: overlay };
}

let sharedPromptModal: ReturnType<typeof createPromptModal> | null = null;

export function getPromptModal() {
  if (!sharedPromptModal) {
    sharedPromptModal = createPromptModal();
  }
  return sharedPromptModal;
}

/** Ask for a non-empty name. Returns null when cancelled. */
export async function promptForName(options: Omit<PromptModalOpenOptions, 'confirmOnly'>) {
  return getPromptModal().open(options);
}

/** Confirm an action. Returns true when confirmed. */
export async function promptConfirm(options: {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
}) {
  const result = await getPromptModal().open({
    title: options.title,
    message: options.message,
    confirmOnly: true,
    confirmLabel: options.confirmLabel || 'Delete',
    cancelLabel: options.cancelLabel || 'Cancel',
  });
  return result != null;
}
