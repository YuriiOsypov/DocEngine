/**
 * Speech-to-text adapter for Voice Fill.
 * MVP: Web Speech API. Cloud STT (Google/Azure) plugs in behind the same interface.
 */

export type SpeechToTextStatus = 'idle' | 'listening' | 'unsupported' | 'error';

export type SpeechToTextResult = {
  transcript: string;
  isFinal: boolean;
  confidence?: number;
};

export type SpeechToTextHandlers = {
  onResult?: (result: SpeechToTextResult) => void;
  onStatus?: (status: SpeechToTextStatus, detail?: string) => void;
  onError?: (message: string) => void;
};

export type SpeechToTextStartOptions = {
  /** BCP-47 language tag(s); first is primary. */
  lang?: string;
  /** Keep listening across multiple utterances. Default true for fill wizard. */
  continuous?: boolean;
  interimResults?: boolean;
};

export interface SpeechToTextAdapter {
  readonly supported: boolean;
  start(options?: SpeechToTextStartOptions): void;
  stop(): void;
  abort(): void;
  isListening(): boolean;
  setHandlers(handlers: SpeechToTextHandlers): void;
  destroy(): void;
}

type RecognitionCtor = new () => SpeechRecognitionLike;

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((event: { error?: string; message?: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
};

type SpeechRecognitionResultEventLike = {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string; confidence?: number };
  }>;
};

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Browser Web Speech API adapter (Chrome / Edge). Not suitable for PHI production.
 */
export function createWebSpeechAdapter(
  initialHandlers: SpeechToTextHandlers = {},
): SpeechToTextAdapter {
  const Ctor = getRecognitionCtor();
  let handlers: SpeechToTextHandlers = { ...initialHandlers };
  let recognition: SpeechRecognitionLike | null = null;
  let listening = false;
  let wantListening = false;

  const supported = !!Ctor;

  function emitStatus(status: SpeechToTextStatus, detail?: string) {
    handlers.onStatus?.(status, detail);
  }

  function ensureRecognition(options: SpeechToTextStartOptions = {}) {
    if (!Ctor) return null;
    if (recognition) return recognition;

    recognition = new Ctor();
    recognition.continuous = options.continuous !== false;
    recognition.interimResults = options.interimResults !== false;
    recognition.maxAlternatives = 1;
    recognition.lang = options.lang || 'en-US';

    recognition.onstart = () => {
      listening = true;
      emitStatus('listening');
    };

    recognition.onend = () => {
      listening = false;
      // Web Speech often stops after a pause; restart while the session is active.
      if (wantListening && recognition) {
        try {
          recognition.start();
          return;
        } catch {
          // Already started or unavailable — fall through.
        }
      }
      emitStatus('idle');
    };

    recognition.onerror = (event) => {
      const code = String(event?.error || event?.message || 'speech-error');
      if (code === 'aborted' || code === 'no-speech') {
        return;
      }
      listening = false;
      emitStatus('error', code);
      handlers.onError?.(code);
    };

    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const row = event.results[i];
        if (!row?.[0]) continue;
        handlers.onResult?.({
          transcript: String(row[0].transcript || '').trim(),
          isFinal: !!row.isFinal,
          confidence: row[0].confidence,
        });
      }
    };

    return recognition;
  }

  return {
    get supported() {
      return supported;
    },

    setHandlers(next) {
      handlers = { ...next };
    },

    start(options = {}) {
      if (!supported) {
        emitStatus('unsupported', 'Web Speech API is not available in this browser.');
        handlers.onError?.('unsupported');
        return;
      }
      const nextLang = options.lang || 'en-US';
      // Browsers often ignore live lang changes — recreate the recognizer.
      if (recognition && recognition.lang && recognition.lang !== nextLang) {
        wantListening = false;
        try {
          recognition.onresult = null;
          recognition.onerror = null;
          recognition.onend = null;
          recognition.onstart = null;
          recognition.abort();
        } catch {
          // ignore
        }
        recognition = null;
        listening = false;
      }
      const rec = ensureRecognition({ ...options, lang: nextLang });
      if (!rec) return;
      rec.lang = nextLang;
      rec.continuous = options.continuous !== false;
      rec.interimResults = options.interimResults !== false;
      wantListening = true;
      if (listening) return;
      try {
        rec.start();
      } catch (err: any) {
        const message = String(err?.message || err || 'start-failed');
        emitStatus('error', message);
        handlers.onError?.(message);
      }
    },

    stop() {
      wantListening = false;
      if (!recognition) return;
      try {
        recognition.stop();
      } catch {
        // ignore
      }
      listening = false;
      emitStatus('idle');
    },

    abort() {
      wantListening = false;
      if (!recognition) return;
      try {
        recognition.abort();
      } catch {
        // ignore
      }
      listening = false;
      emitStatus('idle');
    },

    isListening() {
      return listening;
    },

    destroy() {
      wantListening = false;
      if (recognition) {
        try {
          recognition.onresult = null;
          recognition.onerror = null;
          recognition.onend = null;
          recognition.onstart = null;
          recognition.abort();
        } catch {
          // ignore
        }
      }
      recognition = null;
      listening = false;
    },
  };
}

/** Test/stub adapter that emits transcripts via `emit`. */
export function createStubSpeechAdapter(): SpeechToTextAdapter & {
  emit: (result: SpeechToTextResult) => void;
  setSupported: (value: boolean) => void;
} {
  let handlers: SpeechToTextHandlers = {};
  let listening = false;
  let supported = true;

  return {
    get supported() {
      return supported;
    },
    setSupported(value) {
      supported = !!value;
    },
    setHandlers(next) {
      handlers = { ...next };
    },
    start() {
      if (!supported) {
        handlers.onStatus?.('unsupported');
        handlers.onError?.('unsupported');
        return;
      }
      listening = true;
      handlers.onStatus?.('listening');
    },
    stop() {
      listening = false;
      handlers.onStatus?.('idle');
    },
    abort() {
      listening = false;
      handlers.onStatus?.('idle');
    },
    isListening() {
      return listening;
    },
    destroy() {
      listening = false;
      handlers = {};
    },
    emit(result) {
      handlers.onResult?.(result);
    },
  };
}
