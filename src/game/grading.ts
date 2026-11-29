import type { Question, TypedQuestion } from './types';

/**
 * Normalisation is narrow on purpose: it removes only differences that cannot change
 * meaning. "O(n log n)" and "O(log n)" must never compare equal.
 */
/**
 * Undo input-method artefacts that cannot change meaning: full-width ASCII from CJK IMEs,
 * zero-width characters from copy/paste, the Unicode minus sign, and smart quotes added by
 * mobile keyboards. Deliberately not full NFKC, which would turn "n²" into "n2".
 */
export function cleanInput(raw: string): string {
  return raw
    .replace(/[​-‍⁠﻿]/g, '')
    .replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/　/g, ' ')
    .replace(/−/g, '-')
    .replace(/[“”„]/g, '"')
    .replace(/[‘’‚]/g, "'");
}

export function normalizeTyped(kind: TypedQuestion['normalize'], raw: string): string {
  const s = cleanInput(raw).trim();
  switch (kind) {
    case 'complexity':
      // Lower-case and drop whitespace only. Operators, parentheses and exponents are kept.
      return s.toLowerCase().replace(/\s+/g, '');
    case 'integer': {
      // Allow surrounding whitespace and an optional sign, and nothing else.
      return /^[+-]?\d+$/.test(s) ? String(Number(s)) : `\u0000invalid:${s}`;
    }
    case 'token':
      // A case-sensitive single token, e.g. a variable name or keyword. Strip optional quotes.
      return s.replace(/^(['"`])(.*)\1$/, '$2');
    case 'list':
      // "[1, 2,3]" == "[1,2,3]". Bracket style and element order still matter.
      return s.replace(/\s+/g, '');
  }
}

export function gradeAnswer(q: Question, answer: string): boolean {
  if (q.format === 'choice') {
    if (!/^\d+$/.test(answer)) return false;
    return Number(answer) === q.answerIndex;
  }
  const given = normalizeTyped(q.normalize, answer);
  if (given === '') return false;
  return q.accept.some((a) => normalizeTyped(q.normalize, a) === given);
}

export function displayAnswer(q: Question, answer: string | null): string {
  if (answer === null) return '—';
  if (q.format === 'choice') {
    const i = Number(answer);
    return Number.isInteger(i) && q.choices[i] !== undefined ? q.choices[i] : '—';
  }
  return answer.trim() === '' ? '—' : answer;
}

export function correctAnswerText(q: Question): string {
  return q.format === 'choice' ? q.choices[q.answerIndex] : q.canonical;
}
