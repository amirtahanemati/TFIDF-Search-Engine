/**
 * Persian-aware token normalization and text highlighting helper.
 * Mirrors engine/preprocess.py so matched terms highlight accurately
 * even when raw text contains Arabic Yeh/Kaf, diacritics, ZWNJ, or Persian digits.
 */

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function normalizeToken(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    const code = ch.charCodeAt(0);
    if (code === 0x064a) {
      out += "\u06cc";
    } else if (code === 0x0643) {
      out += "\u06a9";
    } else if (
      code === 0x0640 ||
      code === 0x200c ||
      (code >= 0x064b && code <= 0x0652)
    ) {
      continue;
    } else if (code >= 0x06f0 && code <= 0x06f9) {
      out += String(code - 0x06f0);
    } else if (code >= 0x0660 && code <= 0x0669) {
      out += String(code - 0x0660);
    } else {
      out += ch.toLowerCase();
    }
  }
  return out;
}

export function formatPersianNumber(value: number): string {
  return value.toLocaleString("en-US");
}

export function toAsciiDigits(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    const pIdx = PERSIAN_DIGITS.indexOf(ch);
    if (pIdx !== -1) {
      out += String(pIdx);
      continue;
    }
    const aIdx = ARABIC_DIGITS.indexOf(ch);
    if (aIdx !== -1) {
      out += String(aIdx);
      continue;
    }
    out += ch;
  }
  return out;
}

export interface TextSegment {
  text: string;
  highlighted: boolean;
}

// Split keeping word-like runs (including ZWNJ/diacritics inside Persian words) separate from delimiters.
const SPLIT_RE = /([\p{L}\p{N}\u200c\u0640\u064b-\u0652]+)/gu;

export function splitHighlightSegments(
  text: string,
  terms: string[]
): TextSegment[] {
  if (!text || terms.length === 0) {
    return [{ text, highlighted: false }];
  }

  const termSet = new Set(terms.map((t) => normalizeToken(t)).filter(Boolean));
  if (termSet.size === 0) {
    return [{ text, highlighted: false }];
  }

  const parts = text.split(SPLIT_RE);
  const segments: TextSegment[] = [];

  for (const part of parts) {
    if (!part) continue;
    const isMatch = termSet.has(normalizeToken(part));
    segments.push({ text: part, highlighted: isMatch });
  }

  return segments;
}
