import type {
  VoiceFillController,
  VoiceFillSnapshot,
} from '../voice/voice-fill-controller.js';

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Voice fill panel: current field, available options (checkbox-style for multi), transcript.
 */
export function createVoiceFillPanel(controller: VoiceFillController) {
  const root = document.createElement('div');
  root.className = 'voice-fill-panel';
  root.hidden = true;
  root.setAttribute('aria-label', 'Voice fill');

  const header = document.createElement('div');
  header.className = 'voice-fill-panel__header';
  header.innerHTML = `
    <div class="voice-fill-panel__header-row">
      <span class="voice-fill-panel__title">Voice fill</span>
      <button type="button" class="btn btn-sm voice-fill-panel__close" data-action="close" aria-label="Close voice fill">×</button>
    </div>
    <label class="voice-fill-panel__lang">
      <span class="voice-fill-panel__lang-label">Language</span>
      <select class="voice-fill-panel__lang-select" data-role="lang" data-action="lang" aria-label="Speech language"></select>
    </label>
    <p class="voice-fill-panel__status" data-role="status"></p>
  `;
  root.appendChild(header);

  const body = document.createElement('div');
  body.className = 'voice-fill-panel__body';
  body.innerHTML = `
    <section class="voice-fill-panel__section" data-role="listening">
      <div class="voice-fill-panel__mic-row">
        <span class="voice-fill-panel__mic-dot" data-role="mic-dot" aria-hidden="true"></span>
        <span data-role="phase-label">Idle</span>
      </div>
      <div class="voice-fill-panel__field" data-role="field-block" hidden>
        <span class="voice-fill-panel__field-caption">Current field</span>
        <p class="voice-fill-panel__field-label" data-role="field-label"></p>
      </div>
      <div class="voice-fill-panel__options" data-role="options-block" hidden>
        <span class="voice-fill-panel__field-caption" data-role="options-caption">Available values</span>
        <ul class="voice-fill-panel__option-list" data-role="options"></ul>
      </div>
      <p class="voice-fill-panel__transcript" data-role="transcript"></p>
      <p class="voice-fill-panel__hint" data-role="hint"></p>
    </section>
  `;
  root.appendChild(body);

  const footer = document.createElement('div');
  footer.className = 'voice-fill-panel__footer';
  footer.innerHTML = `
    <button
      type="button"
      class="voice-fill-panel__suspend"
      data-action="suspend"
      data-role="suspend"
      aria-pressed="false"
    >Pause mic</button>
  `;
  root.appendChild(footer);

  const statusEl = header.querySelector('[data-role="status"]') as HTMLElement;
  const langSelect = header.querySelector('[data-role="lang"]') as HTMLSelectElement;
  const phaseLabel = body.querySelector('[data-role="phase-label"]') as HTMLElement;
  const micDot = body.querySelector('[data-role="mic-dot"]') as HTMLElement;
  const suspendBtn = footer.querySelector('[data-role="suspend"]') as HTMLButtonElement;
  const transcriptEl = body.querySelector('[data-role="transcript"]') as HTMLElement;
  const fieldBlock = body.querySelector('[data-role="field-block"]') as HTMLElement;
  const fieldLabel = body.querySelector('[data-role="field-label"]') as HTMLElement;
  const optionsBlock = body.querySelector('[data-role="options-block"]') as HTMLElement;
  const optionsCaption = body.querySelector('[data-role="options-caption"]') as HTMLElement;
  const optionsEl = body.querySelector('[data-role="options"]') as HTMLElement;
  const hintEl = body.querySelector('[data-role="hint"]') as HTMLElement;

  function phaseText(snapshot: VoiceFillSnapshot) {
    if (snapshot.suspended) return 'Paused — talk with patient';
    switch (snapshot.phase) {
      case 'listeningNavigate':
        return snapshot.listening
          ? 'Listening for field…'
          : 'Ready — say or click a field';
      case 'listeningAnswer':
        return snapshot.listening ? 'Listening for answer…' : 'Ready for answer';
      case 'unsupported':
        return 'Speech not supported';
      case 'error':
        return 'Speech error';
      default:
        return 'Idle';
    }
  }

  function syncLanguageOptions(snapshot: VoiceFillSnapshot) {
    const languages = snapshot.languages ?? [];
    const current = snapshot.lang || 'en-US';
    const optionHtml = languages
      .map(
        (lang) =>
          `<option value="${escapeHtml(lang.code)}"${lang.code === current ? ' selected' : ''}>${escapeHtml(lang.label)}</option>`,
      )
      .join('');
    if (langSelect.innerHTML !== optionHtml) {
      langSelect.innerHTML = optionHtml;
    } else if (langSelect.value !== current) {
      langSelect.value = current;
    }
  }

  function render(snapshot: VoiceFillSnapshot) {
    root.hidden = !snapshot.open;
    root.classList.toggle('voice-fill-panel--suspended', !!snapshot.suspended);
    statusEl.textContent = snapshot.statusMessage || snapshot.error || '';
    syncLanguageOptions(snapshot);
    phaseLabel.textContent = phaseText(snapshot);
    micDot.classList.toggle(
      'voice-fill-panel__mic-dot--live',
      snapshot.listening && !snapshot.suspended,
    );
    micDot.classList.toggle('voice-fill-panel__mic-dot--paused', !!snapshot.suspended);

    const canToggleMic =
      snapshot.open &&
      snapshot.phase !== 'unsupported' &&
      snapshot.phase !== 'idle';
    footer.hidden = !canToggleMic;
    suspendBtn.hidden = !canToggleMic;
    suspendBtn.disabled = !canToggleMic;
    suspendBtn.setAttribute('aria-pressed', snapshot.suspended ? 'true' : 'false');
    suspendBtn.classList.toggle('voice-fill-panel__suspend--resume', !!snapshot.suspended);
    suspendBtn.classList.toggle('voice-fill-panel__suspend--pause', !snapshot.suspended);
    suspendBtn.textContent = snapshot.suspended ? 'Resume mic' : 'Pause mic';
    suspendBtn.title = snapshot.suspended
      ? 'Resume dictation'
      : 'Pause mic to talk with the patient';

    const hasField = !!snapshot.focusedFieldId && !!snapshot.focusedLabel;
    fieldBlock.hidden = !hasField;
    fieldLabel.textContent = snapshot.focusedLabel || '';

    const options = snapshot.focusedOptions ?? [];
    const multi = !!snapshot.focusedMulti;
    optionsBlock.hidden = !hasField || options.length === 0;
    optionsBlock.classList.toggle('voice-fill-panel__options--multi', multi);
    optionsCaption.textContent =
      snapshot.focusedSchemaType === 'tree'
        ? 'Tree values'
        : multi
          ? 'Select values'
          : 'Available values';

    optionsEl.className = multi
      ? 'voice-fill-panel__option-list voice-fill-panel__option-list--multi'
      : 'voice-fill-panel__option-list';

    optionsEl.innerHTML = options
      .map((opt) => {
        const selected = !!opt.selected;
        if (multi) {
          return `
            <li>
              <label class="voice-fill-panel__check${selected ? ' is-selected' : ''}">
                <input
                  type="checkbox"
                  data-action="option"
                  data-label="${escapeHtml(opt.label)}"
                  ${selected ? 'checked' : ''}
                />
                <span>${escapeHtml(opt.label)}</span>
              </label>
            </li>
          `;
        }
        return `
          <li>
            <button
              type="button"
              class="voice-fill-panel__option-btn${selected ? ' is-selected' : ''}"
              data-action="option"
              data-label="${escapeHtml(opt.label)}"
            >
              ${escapeHtml(opt.label)}
            </button>
          </li>
        `;
      })
      .join('');

    const shown = snapshot.interimTranscript || snapshot.transcript;
    transcriptEl.textContent = shown
      ? shown
      : snapshot.suspended
        ? 'Mic paused'
        : snapshot.listening
          ? '…'
          : '—';

    if (snapshot.suspended) {
      hintEl.textContent =
        'Mic is off. Talk with the patient, then press Resume mic.';
    } else if (snapshot.phase === 'listeningNavigate') {
      hintEl.textContent = 'Say a field label, or click a field on the document.';
    } else if (snapshot.phase === 'listeningAnswer') {
      if (snapshot.focusedSchemaType === 'tree') {
        hintEl.textContent =
          'Speak a tree value (or check several). Nested leaves use the full path, e.g. “pain in the eye”.';
      } else if (multi) {
        hintEl.textContent =
          'Check multiple values with the mouse (or speak them). Then click the next field.';
      } else if (options.length) {
        hintEl.textContent =
          'Speak a value from the list (or click one). Choice fields advance automatically.';
      } else {
        hintEl.textContent = 'Speak the value. It will fill automatically.';
      }
    } else {
      hintEl.textContent = '';
    }
  }

  root.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement | null)?.closest?.(
      '[data-action]',
    ) as HTMLElement | null;
    if (!target) return;
    const action = target.dataset.action;
    if (action === 'close') {
      event.preventDefault();
      event.stopPropagation();
      controller.closePanel();
      return;
    }
    if (action === 'suspend') {
      event.preventDefault();
      event.stopPropagation();
      controller.toggleSuspend();
      return;
    }
    if (action === 'option' && target.dataset.label) {
      // Checkbox change is handled on 'change'; button click here.
      if (target instanceof HTMLInputElement && target.type === 'checkbox') {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      controller.selectOption(target.dataset.label);
    }
  });

  root.addEventListener('change', (event) => {
    const target = event.target as HTMLInputElement | HTMLSelectElement | null;
    if (!target) return;
    if (target instanceof HTMLSelectElement && target.dataset.action === 'lang') {
      event.stopPropagation();
      controller.setLanguage(target.value);
      return;
    }
    if (!(target instanceof HTMLInputElement)) return;
    if (target.type !== 'checkbox' || target.dataset.action !== 'option') {
      return;
    }
    const label = target.dataset.label;
    if (!label) return;
    event.stopPropagation();
    controller.selectOption(label);
  });

  return {
    element: root,
    render,
    show() {
      root.hidden = false;
    },
    hide() {
      root.hidden = true;
    },
    destroy() {
      root.remove();
    },
  };
}

export type VoiceFillPanel = ReturnType<typeof createVoiceFillPanel>;
