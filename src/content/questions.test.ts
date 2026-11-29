import { execFileSync, spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { dailySeed, selectQuestions } from '../game/daily';
import { gradeAnswer, normalizeTyped } from '../game/grading';
import { BANK_VERSION, QUESTIONS } from './questions';

const strip = (s: string) => s.replace(/\s+/g, '');
const hasPython = spawnSync('python3', ['--version']).status === 0;

describe('question bank integrity', () => {
  it('has unique, stable-looking IDs', () => {
    const ids = QUESTIONS.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[emh]-[a-z]{2}-[a-z0-9-]+$/);
  });

  it('ID prefixes agree with difficulty', () => {
    for (const q of QUESTIONS) expect(q.id[0]).toBe(q.difficulty[0]);
  });

  it('has enough questions per tier for varied dailies', () => {
    const count = (d: string) => QUESTIONS.filter((q) => q.difficulty === d).length;
    expect(count('easy')).toBeGreaterThanOrEqual(10);
    expect(count('medium')).toBeGreaterThanOrEqual(12);
    expect(count('hard')).toBeGreaterThanOrEqual(10);
  });

  it.each(QUESTIONS.map((q) => [q.id, q] as const))('%s is well-formed', (_id, q) => {
    expect(q.prompt.length).toBeGreaterThan(10);
    expect(q.explanation.length).toBeGreaterThan(40);
    expect(q.takeaway.length).toBeGreaterThan(10);
    expect(q.timeLimitSec).toBeGreaterThanOrEqual(30);
    expect(q.timeLimitSec).toBeLessThanOrEqual(90);
    if (q.format === 'choice') {
      expect(q.choices.length).toBeGreaterThanOrEqual(3);
      expect(new Set(q.choices).size).toBe(q.choices.length);
      expect(q.answerIndex).toBeGreaterThanOrEqual(0);
      expect(q.answerIndex).toBeLessThan(q.choices.length);
      // Exactly one choice grades as correct.
      expect(q.choices.filter((_, i) => gradeAnswer(q, String(i)))).toHaveLength(1);
    } else {
      expect(q.accept).toContain(q.canonical);
      for (const a of q.accept) expect(gradeAnswer(q, a)).toBe(true);
      expect(gradeAnswer(q, '')).toBe(false);
      expect(gradeAnswer(q, '   ')).toBe(false);
    }
  });
});

describe('runnable snippets produce the stated output', () => {
  const runnable = QUESTIONS.filter((q) => q.expectedOutput !== undefined && q.code);
  it('has runnable checks for every code-trace question', () => {
    for (const q of QUESTIONS.filter((x) => x.topic === 'code-trace')) expect(q.expectedOutput, q.id).toBeDefined();
  });

  it.each(runnable.map((q) => [q.id, q] as const))('%s', (_id, q) => {
    const { lang, source } = q.code!;
    if (lang === 'python' && !hasPython) return; // python3 unavailable: reported as skipped in QA notes
    const out =
      lang === 'javascript'
        ? execFileSync(process.execPath, ['-e', source], { encoding: 'utf8' })
        : execFileSync('python3', ['-I', '-c', source], { encoding: 'utf8' });
    expect(strip(out)).toBe(strip(q.expectedOutput!));
    // The stated answer must match what the code really printed.
    if (q.format === 'typed') expect(gradeAnswer(q, out.trim())).toBe(true);
    else expect(strip(q.choices[q.answerIndex]).replace(/\s/g, '')).toBe(strip(q.expectedOutput!).replace(/\n/g, ''));
  });
});

describe('typed grading is narrow', () => {
  const pairs = QUESTIONS.find((q) => q.id === 'e-cx-pair-loops')!;
  const nlogn = QUESTIONS.find((q) => q.id === 'm-cx-merge-sort-recurrence')!;
  const intQ = QUESTIONS.find((q) => q.id === 'm-ec-floor-division')!;
  const listQ = QUESTIONS.find((q) => q.id === 'm-ct-js-default-sort')!;

  it('accepts curated complexity aliases with spacing and case differences', () => {
    expect(gradeAnswer(pairs, 'o( n^2 )')).toBe(true);
    expect(gradeAnswer(nlogn, 'O(nlogn)')).toBe(true);
    expect(gradeAnswer(nlogn, ' o(N LOG N) ')).toBe(true);
  });
  it('does not confuse distinct complexities', () => {
    expect(gradeAnswer(nlogn, 'O(log n)')).toBe(false);
    expect(gradeAnswer(nlogn, 'O(n)')).toBe(false);
    expect(gradeAnswer(pairs, 'O(n)')).toBe(false);
    expect(gradeAnswer(pairs, 'O(2^n)')).toBe(false);
    expect(gradeAnswer(pairs, 'n^2 or O(n^2)')).toBe(false); // no substring matching
  });
  it('integers: sign matters, junk is rejected', () => {
    expect(gradeAnswer(intQ, ' -4 ')).toBe(true);
    expect(gradeAnswer(intQ, '4')).toBe(false);
    expect(gradeAnswer(intQ, '-4.0')).toBe(false);
    expect(gradeAnswer(intQ, '+-4')).toBe(false);
    expect(normalizeTyped('integer', '+7')).toBe('7');
  });
  it('lists: whitespace-insensitive, order-sensitive', () => {
    expect(gradeAnswer(listQ, '[1,10,2,9]')).toBe(true);
    expect(gradeAnswer(listQ, '[ 1, 10, 2, 9 ]')).toBe(true);
    expect(gradeAnswer(listQ, '[1, 2, 9, 10]')).toBe(false);
  });
  it('choice answers must be clean indices', () => {
    const c = QUESTIONS.find((q) => q.format === 'choice')!;
    expect(gradeAnswer(c, 'abc')).toBe(false);
    expect(gradeAnswer(c, '-1')).toBe(false);
  });
});

describe('daily selection', () => {
  it('is deterministic for a date and independent of bank declaration order', () => {
    const a = selectQuestions(QUESTIONS, dailySeed('2026-11-28', BANK_VERSION));
    const b = selectQuestions([...QUESTIONS].reverse(), dailySeed('2026-11-28', BANK_VERSION));
    expect(a).toEqual(b);
    expect(new Set(a).size).toBe(7);
  });
  it('varies across days', () => {
    const days = Array.from({ length: 14 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
    const sets = new Set(days.map((d) => selectQuestions(QUESTIONS, dailySeed(d, BANK_VERSION)).join(',')));
    expect(sets.size).toBeGreaterThan(10);
  });
});
