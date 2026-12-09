import { ACTION_ICONS } from './action-icons.js';

/**
 * Document action strip for host chrome (header). Preview lives here so it
 * stays available in fill mode next to Design mode — not on the format toolbar.
 * Optional Voice fill toggle for fill-mode assist.
 */
export function createDocumentActions({
  onPreview = null,
  onVoiceFill = null,
}: {
  onPreview?: (() => void) | null;
  onVoiceFill?: (() => void) | null;
} = {}) {
  const bar = document.createElement('div');
  bar.className = 'document-actions';

  let previewHandler: (() => void) | null = onPreview ?? null;
  let voiceHandler: (() => void) | null = onVoiceFill ?? null;
  let voiceActive = false;

  // Voice first (left of Preview) so it sits next to Design mode in host chrome.
  const btnVoice = document.createElement('button');
  btnVoice.type = 'button';
  btnVoice.className = 'btn btn-sm document-actions__btn document-actions__btn--voice';
  btnVoice.innerHTML = `${ACTION_ICONS.mic}<span>Voice</span>`;
  btnVoice.title = 'Voice fill';
  btnVoice.setAttribute('aria-label', 'Voice fill');
  btnVoice.setAttribute('aria-pressed', 'false');
  btnVoice.hidden = !voiceHandler;
  btnVoice.addEventListener('click', (e: any) => {
    e.preventDefault();
    e.stopPropagation();
    voiceHandler?.();
  });
  bar.appendChild(btnVoice);

  const btnPreview = document.createElement('button');
  btnPreview.type = 'button';
  btnPreview.className = 'btn btn-sm document-actions__btn document-actions__btn--preview';
  btnPreview.innerHTML = `${ACTION_ICONS.preview}<span>Preview</span>`;
  btnPreview.title = 'Preview document';
  btnPreview.setAttribute('aria-label', 'Preview document');
  btnPreview.hidden = !previewHandler;
  btnPreview.addEventListener('click', (e: any) => {
    e.preventDefault();
    e.stopPropagation();
    previewHandler?.();
  });
  bar.appendChild(btnPreview);

  function syncBarVisibility() {
    bar.hidden = !previewHandler && !voiceHandler;
  }

  syncBarVisibility();

  return {
    element: bar,
    setOnPreview(handler: (() => void) | null) {
      previewHandler = handler;
      btnPreview.hidden = !handler;
      syncBarVisibility();
    },
    setOnVoiceFill(handler: (() => void) | null) {
      voiceHandler = handler;
      btnVoice.hidden = !handler;
      syncBarVisibility();
    },
    setVoiceActive(active: boolean) {
      voiceActive = !!active;
      btnVoice.classList.toggle('is-active', voiceActive);
      btnVoice.setAttribute('aria-pressed', voiceActive ? 'true' : 'false');
      btnVoice.title = voiceActive ? 'Stop voice fill' : 'Voice fill';
    },
    setBusy(busy: any) {
      btnPreview.disabled = !!busy;
      btnPreview.title = busy ? 'Generating preview…' : 'Preview document';
      btnVoice.disabled = !!busy;
    },
  };
}
