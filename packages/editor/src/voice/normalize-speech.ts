/**
 * Shared text normalization for voice label / answer matching (EN + ES).
 */

const ACCENT_MAP: Record<string, string> = {
  á: 'a',
  à: 'a',
  ä: 'a',
  â: 'a',
  ã: 'a',
  é: 'e',
  è: 'e',
  ë: 'e',
  ê: 'e',
  í: 'i',
  ì: 'i',
  ï: 'i',
  î: 'i',
  ó: 'o',
  ò: 'o',
  ö: 'o',
  ô: 'o',
  õ: 'o',
  ú: 'u',
  ù: 'u',
  ü: 'u',
  û: 'u',
  ñ: 'n',
  ç: 'c',
};

/** Strip accents, punctuation, collapse whitespace, lowercase. */
export function normalizeSpeechText(input: unknown): string {
  let text = String(input ?? '')
    .toLowerCase()
    .trim();
  if (!text) return '';

  text = text.replace(/[áàäâãéèëêíìïîóòöôõúùüûñç]/g, (ch) => ACCENT_MAP[ch] ?? ch);
  // Drop bilingual path separators so "Shoes off / quitarse…" → comparable tokens.
  text = text.replace(/[\/|]+/g, ' ');
  text = text.replace(/[^a-z0-9\s]+/g, ' ');
  text = text.replace(/\s+/g, ' ').trim();
  return text;
}

const WORD_NUMBERS: Record<string, number> = {
  zero: 0,
  oh: 0,
  nought: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  // Spanish
  cero: 0,
  uno: 1,
  una: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
};

/**
 * Parse written or spoken numeric phrases used in refractive / list options.
 * Examples: "-2.00", "minus 2", "minus two", "0.25", "point 25".
 */
export function parseSpeechNumber(input: unknown): number | null {
  const raw = String(input ?? '')
    .toLowerCase()
    .trim()
    .replace(/[−–—]/g, '-')
    .replace(/[＋]/g, '+');
  if (!raw) return null;

  // Direct numeric label: -2.00, +1.25, 0.5, 2
  if (/^[+-]?\d+(\.\d+)?$/.test(raw.replace(/\s+/g, ''))) {
    const n = Number(raw.replace(/\s+/g, ''));
    return Number.isFinite(n) ? n : null;
  }

  let text = raw.replace(/[áàäâãéèëêíìïîóòöôõúùüûñç]/g, (ch) => ACCENT_MAP[ch] ?? ch);
  text = text.replace(/[^a-z0-9.\s+-]+/g, ' ').replace(/\s+/g, ' ').trim();

  let sign = 1;
  if (/^(minus|menos|negative|negativo)\b/.test(text)) {
    sign = -1;
    text = text.replace(/^(minus|menos|negative|negativo)\s+/, '');
  } else if (/^(plus|mas|positive|positivo)\b/.test(text)) {
    text = text.replace(/^(plus|mas|positive|positivo)\s+/, '');
  } else if (text.startsWith('-')) {
    sign = -1;
    text = text.slice(1).trim();
  } else if (text.startsWith('+')) {
    text = text.slice(1).trim();
  }

  if (!text) return null;

  // "point 25" / "punto 25"
  const pointOnly = text.match(/^(?:point|punto)\s+(\d+)$/);
  if (pointOnly) {
    const frac = Number(`0.${pointOnly[1]}`);
    return Number.isFinite(frac) ? sign * frac : null;
  }

  // "2 point 5" / "2.5"
  const pointMix = text.match(/^(\d+)\s*(?:point|punto)\s*(\d+)$/);
  if (pointMix) {
    const n = Number(`${pointMix[1]}.${pointMix[2]}`);
    return Number.isFinite(n) ? sign * n : null;
  }

  if (/^\d+(\.\d+)?$/.test(text)) {
    const n = Number(text);
    return Number.isFinite(n) ? sign * n : null;
  }

  // word number: "two", optionally "two point five"
  const wordPoint = text.match(/^([a-z]+)\s+(?:point|punto)\s+(\d+)$/);
  if (wordPoint && WORD_NUMBERS[wordPoint[1]] != null) {
    const n = Number(`${WORD_NUMBERS[wordPoint[1]]}.${wordPoint[2]}`);
    return Number.isFinite(n) ? sign * n : null;
  }

  if (WORD_NUMBERS[text] != null) {
    return sign * WORD_NUMBERS[text];
  }

  return null;
}

function numbersNearlyEqual(a: number, b: number) {
  return Math.abs(a - b) < 1e-6;
}

/**
 * Spoken aliases for clinical symbol options (-, +, ++, +++) and numeric labels.
 * Labels like "-" or "-2.00" normalize poorly, so voice needs these phrases.
 */
export function expandOptionSpeechAliases(label: unknown): string[] {
  const raw = String(label ?? '').trim();
  if (!raw) return [];

  const compact = raw
    .replace(/\s+/g, '')
    .replace(/[−–—]/g, '-')
    .replace(/[＋]/g, '+');

  if (compact === '-') {
    return ['minus', 'menos', 'dash', 'hyphen'];
  }

  const plusMatch = compact.match(/^\+{1,4}$/);
  if (plusMatch) {
    const n = plusMatch[0].length;
    if (n === 1) {
      return ['plus', 'mas', 'más', 'positive'];
    }
    if (n === 2) {
      return [
        'plus plus',
        'plusplus',
        'double plus',
        'two plus',
        'two pluses',
        'doble mas',
        'doble más',
        'dos mas',
        'dos más',
      ];
    }
    if (n === 3) {
      return [
        'plus plus plus',
        'plusplusplus',
        'triple plus',
        'three plus',
        'three pluses',
        'triple mas',
        'triple más',
        'tres mas',
        'tres más',
      ];
    }
    return [
      'plus plus plus plus',
      'plusplusplusplus',
      'quadruple plus',
      'four plus',
      'four pluses',
      'cuatro mas',
      'cuatro más',
    ];
  }

  const numeric = parseSpeechNumber(raw);
  if (numeric == null) return [];

  const aliases = new Set<string>();
  const abs = Math.abs(numeric);
  const absText = String(abs);
  // Trim trailing zeros in decimal display forms: 2, 2.0, 2.00
  const absCompact = Number.isInteger(abs)
    ? String(abs)
    : absText.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');

  if (numeric < 0) {
    aliases.add(`minus ${absCompact}`);
    aliases.add(`minus ${absText}`);
    aliases.add(`menos ${absCompact}`);
    aliases.add(`-${absCompact}`);
    aliases.add(`-${absText}`);
    if (Number.isInteger(abs) && abs <= 12) {
      const word = Object.entries(WORD_NUMBERS).find(([, v]) => v === abs)?.[0];
      if (word && word !== 'oh' && word !== 'nought' && word !== 'cero' && word !== 'una') {
        aliases.add(`minus ${word}`);
        aliases.add(`menos ${word}`);
      }
    }
  } else if (numeric > 0) {
    aliases.add(absCompact);
    aliases.add(absText);
    aliases.add(`plus ${absCompact}`);
    aliases.add(`+${absCompact}`);
  } else {
    aliases.add('zero');
    aliases.add('0');
    aliases.add('oh');
    aliases.add('cero');
  }

  // Common decimal speech: -0.25 → "minus point 25"
  if (!Number.isInteger(abs) && abs < 1) {
    const frac = absText.replace(/^0\./, '');
    if (frac) {
      if (numeric < 0) {
        aliases.add(`minus point ${frac}`);
        aliases.add(`menos punto ${frac}`);
      } else {
        aliases.add(`point ${frac}`);
        aliases.add(`punto ${frac}`);
      }
    }
  }

  return [...aliases];
}

/** Split a bilingual "English / Spanish" label into candidate phrases. */
export function splitBilingualLabel(label: unknown): string[] {
  const raw = String(label ?? '').trim();
  if (!raw) return [];
  const parts = raw
    .split(/\s*\/\s*|\s*\|\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  const out = new Set<string>();
  out.add(raw);
  for (const part of parts) out.add(part);
  return [...out];
}

/** Light stemming so "allergy" ≈ "allergies", "shoe" ≈ "shoes". */
export function stemSpeechToken(token: string): string {
  const t = String(token || '');
  if (t.length <= 3) return t;
  if (t.endsWith('ies') && t.length > 4) return `${t.slice(0, -3)}y`;
  if (t.endsWith('ses') && t.length > 4) return t.slice(0, -2);
  if (t.endsWith('es') && t.length > 4) return t.slice(0, -2);
  if (t.endsWith('s') && !t.endsWith('ss')) return t.slice(0, -1);
  return t;
}

function tokenizeSpeech(text: string): string[] {
  return text.split(' ').filter(Boolean);
}

function stemText(text: string): string {
  return tokenizeSpeech(text).map(stemSpeechToken).join(' ');
}

/**
 * Cheap token overlap score in [0, 1].
 * Exact normalized equality → 1; substring / plural stem → high; else Jaccard-ish.
 */
export function speechSimilarity(a: unknown, b: unknown): number {
  const leftNum = parseSpeechNumber(a);
  const rightNum = parseSpeechNumber(b);
  if (leftNum != null && rightNum != null && numbersNearlyEqual(leftNum, rightNum)) {
    return 1;
  }

  const left = normalizeSpeechText(a);
  const right = normalizeSpeechText(b);
  if (!left || !right) return 0;
  if (left === right) return 1;

  const leftStem = stemText(left);
  const rightStem = stemText(right);
  if (leftStem && rightStem && leftStem === rightStem) return 0.96;

  if (
    left.includes(right) ||
    right.includes(left) ||
    leftStem.includes(rightStem) ||
    rightStem.includes(leftStem)
  ) {
    const shorter = Math.min(left.length, right.length);
    const longer = Math.max(left.length, right.length);
    return 0.72 + (shorter / longer) * 0.2;
  }

  const aTokens = new Set(tokenizeSpeech(leftStem));
  const bTokens = new Set(tokenizeSpeech(rightStem));
  if (!aTokens.size || !bTokens.size) return 0;

  let intersection = 0;
  for (const t of aTokens) {
    if (bTokens.has(t)) intersection += 1;
  }
  const union = aTokens.size + bTokens.size - intersection;
  return union > 0 ? intersection / union : 0;
}

/** Best similarity of `spoken` against any of the candidate phrases. */
export function bestSpeechSimilarity(spoken: unknown, candidates: Iterable<string>): number {
  let best = 0;
  for (const candidate of candidates) {
    best = Math.max(best, speechSimilarity(spoken, candidate));
  }
  return best;
}
