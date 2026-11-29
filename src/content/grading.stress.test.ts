/** Adversarial grader inputs (question-grading-stress skill). */
import { describe, expect, it } from 'vitest';
import { gradeAnswer } from '../game/grading';
import { getQuestion, QUESTIONS } from './questions';

const q = getQuestion;

describe('grader: inputs that must be ACCEPTED (fair alternatives)', () => {
  it.each([
    ['m-cx-merge-sort-recurrence', 'O(n log n) '], // trailing NBSP
    ['m-cx-merge-sort-recurrence', '\tO(n\tlog n)\n'],
    ['m-cx-merge-sort-recurrence', 'O(n log n)​'], // zero-width space from copy/paste
    ['m-cx-merge-sort-recurrence', 'Ｏ(ｎ ｌｏｇ ｎ)'], // full-width IME input
    ['e-cx-pair-loops', 'O(N^2)'],
    ['e-cx-pair-loops', 'O(n²)'],
    ['e-ct-js-concat-order', '“123”'], // iOS smart quotes
    ['e-ct-js-concat-order', "'123'"],
    ['m-ec-floor-division', ' -4 '],
    ['m-ec-floor-division', '−4'], // U+2212 minus sign (macOS / iOS punctuation)
    ['m-ct-js-default-sort', '[1,10,2,9]'],
    ['m-ct-js-default-sort', '[ 1, 10, 2, 9 ]'],
    ['h-cx-bitmask-subsets', 'O(2^n * n)'],
  ])('%s accepts %j', (id, input) => {
    expect(gradeAnswer(q(id), input)).toBe(true);
  });
});

describe('grader: inputs that must be REJECTED', () => {
  it.each([
    ['m-cx-merge-sort-recurrence', 'O(log n)'],
    ['m-cx-merge-sort-recurrence', 'O(n) or O(n log n)'], // contradictory multi-answer
    ['m-cx-merge-sort-recurrence', 'not O(n log n)'],
    ['m-cx-merge-sort-recurrence', 'O(n log n'.repeat(5000)], // huge input
    ['e-cx-pair-loops', 'O(n2)'], // ambiguous: not an accepted alias
    ['e-cx-pair-loops', 'n^2'],
    ['e-cx-pair-loops', 'O(n^3)'],
    ['m-ec-floor-division', '-3'],
    ['m-ec-floor-division', '4'],
    ['m-ec-floor-division', '-4.0'],
    ['m-ec-floor-division', '--4'],
    ['m-ec-floor-division', '٤'], // Arabic-Indic digit is not the ASCII answer
    ['m-ct-js-default-sort', '[1, 2, 9, 10]'],
    ['m-ct-js-default-sort', '1, 10, 2, 9'],
    ['e-ct-js-concat-order', '6'],
    ['e-ct-js-concat-order', '<b>123</b>'], // markup is not stripped into a match
    ['e-ct-js-push-return', ''],
  ])('%s rejects %j', (id, input) => {
    expect(gradeAnswer(q(id), input)).toBe(false);
  });

  it('choice answers reject non-index strings', () => {
    const c = QUESTIONS.find((x) => x.format === 'choice')!;
    for (const bad of ['', ' ', '1.0', '01x', '-1', '99', 'NaN', '__proto__', 'constructor']) expect(gradeAnswer(c, bad)).toBe(false);
  });
});

describe('every typed question: correct canonical accepted, every other question canonical rejected', () => {
  const typed = QUESTIONS.filter((x) => x.format === 'typed');
  it.each(typed.map((t) => [t.id, t] as const))('%s', (_id, t) => {
    if (t.format !== 'typed') return;
    expect(gradeAnswer(t, t.canonical)).toBe(true);
    // Cross-question negatives: canonicals of other typed questions with a different meaning must not pass.
    for (const other of typed) {
      if (other.format !== 'typed' || other.id === t.id) continue;
      if (t.accept.includes(other.canonical)) continue; // same answer legitimately (e.g. both "4")
      expect(gradeAnswer(t, other.canonical), `${t.id} accepted ${other.canonical}`).toBe(false);
    }
  });
});
