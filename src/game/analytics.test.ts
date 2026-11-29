import { describe, expect, it } from 'vitest';
import { QUESTIONS } from '../content/questions';
import { pacing, pct, recentDives, runReport, skillSonar, statusFor, windowTotals } from './analytics';
import type { Attempt } from './history';
import { skillOf, type Skill } from './skills';
import type { Outcome, RoundResult } from './types';

const DAY = 86_400_000;
const NOW = Date.parse('2026-11-29T12:00:00Z');
const lookup = (id: string) => QUESTIONS.find((q) => q.id === id);
const idsOf = (skill: Skill) => QUESTIONS.filter((q) => skillOf(q.topic) === skill).map((q) => q.id);
let n = 0;
const att = (q: string, o: Outcome, at = NOW - DAY, extra: Partial<Attempt> = {}): Attempt => ({ k: `r${n++}:0`, q, o, at, ...extra });

describe('runReport (oracle fixtures from the analytics skill)', () => {
  const res = (outs: Outcome[]): RoundResult[] => outs.map((o, i) => ({ questionId: QUESTIONS[i].id, outcome: o, answer: null, elapsedMs: 0 }));
  it('4 correct, 1 incorrect, 1 skipped, 1 timeout → 400 XP, 4,000 m, 4/7, 80% answered accuracy', () => {
    expect(runReport(res(['correct', 'correct', 'correct', 'correct', 'incorrect', 'skipped', 'timeout']))).toEqual({
      xp: 400, depth: 4000, correct: 4, total: 7, answered: 5, accuracy: 0.8, skipped: 1, timeouts: 1,
    });
  });
  it('nothing answered → accuracy null, never 0 or NaN', () => {
    const r = runReport(res(['skipped', 'timeout', 'skipped', 'timeout', 'skipped', 'timeout', 'skipped']));
    expect(r.accuracy).toBeNull();
    expect(r.answered).toBe(0);
  });
  it('all correct / all wrong', () => {
    expect(runReport(res(Array(7).fill('correct'))).accuracy).toBe(1);
    expect(runReport(res(Array(7).fill('incorrect'))).accuracy).toBe(0);
  });
  it('pct rounds down so a value below a threshold never displays as the threshold', () => {
    expect(pct(0.7999)).toBe('79%');
    expect(pct(0.8)).toBe('80%');
    expect(pct(0.6)).toBe('60%');
    expect(pct(3 / 5)).toBe('60%');
    expect(pct(0.5999)).toBe('59%');
  });
});

describe('status thresholds', () => {
  it.each([
    [0, 0, 'unexplored'],
    [1, 1, 'early'],
    [4, 4, 'early'],
    [5, 2, 'needs-practice'],
    [5, 3, 'developing'], // exactly 60%
    [10, 7, 'developing'],
    [5, 4, 'strong'], // exactly 80%
    [10, 8, 'strong'],
    [100, 79, 'developing'],
    [100, 59, 'needs-practice'],
  ] as const)('%i families, %i correct → %s', (f, c, s) => expect(statusFor(f, c)).toBe(s));
});

describe('skillSonar', () => {
  const cx = idsOf('complexity');
  const ds = idsOf('data-structures');
  it('latest answered per distinct question; repeats do not inflate; secondary skills untouched', () => {
    const h = [att(cx[0], 'incorrect', NOW - 3 * DAY), att(cx[0], 'correct', NOW - 2 * DAY), att(cx[1], 'correct'), att(cx[1], 'correct')];
    const s = skillSonar(h, lookup, NOW);
    expect(s.find((x) => x.skill === 'complexity')).toMatchObject({ families: 2, correctFamilies: 2, status: 'early' });
    expect(s.filter((x) => x.skill !== 'complexity').every((x) => x.families === 0 && x.status === 'unexplored' && x.accuracy === null)).toBe(true);
  });
  it('old correct then new incorrect → incorrect counts (and reverse)', () => {
    expect(skillSonar([att(cx[0], 'correct', NOW - 5 * DAY), att(cx[0], 'incorrect', NOW - DAY)], lookup, NOW)[0].correctFamilies).toBe(0);
    expect(skillSonar([att(cx[0], 'incorrect', NOW - 5 * DAY), att(cx[0], 'correct', NOW - DAY)], lookup, NOW)[0].correctFamilies).toBe(1);
  });
  it('same timestamp: the later record wins (stable)', () => {
    const t = NOW - DAY;
    expect(skillSonar([att(cx[0], 'correct', t), att(cx[0], 'incorrect', t)], lookup, NOW)[0].correctFamilies).toBe(0);
  });
  it('skips and timeouts are not knowledge evidence', () => {
    const s = skillSonar([att(cx[0], 'skipped'), att(cx[1], 'timeout')], lookup, NOW)[0];
    expect(s).toMatchObject({ families: 0, status: 'unexplored' });
  });
  it('30-day window with an injected clock; future records ignored', () => {
    const h = [att(cx[0], 'correct', NOW - 30 * DAY), att(cx[1], 'correct', NOW - 30 * DAY - 1), att(cx[2], 'correct', NOW + 1000)];
    expect(skillSonar(h, lookup, NOW)[0].families).toBe(1);
  });
  it('retired question IDs are ignored', () => {
    expect(skillSonar([att('gone', 'correct')], lookup, NOW).every((x) => x.families === 0)).toBe(true);
  });
  it('4 vs 5 families at the threshold', () => {
    const four = ds.slice(0, 4).map((q) => att(q, 'correct'));
    expect(skillSonar(four, lookup, NOW)[1].status).toBe('early');
    expect(skillSonar([...four, att(ds[4], 'incorrect')], lookup, NOW)[1]).toMatchObject({ families: 5, correctFamilies: 4, status: 'strong' });
  });
});

describe('pacing (separate from knowledge)', () => {
  const ids = QUESTIONS.map((q) => q.id);
  it('needs ≥5 timed rounds and ≥2 timeouts; untimed and legacy rounds excluded', () => {
    const timed = (o: Outcome, ms = 10_000) => att(ids[n % 40], o, NOW - DAY, { t: true, ms });
    expect(pacing([timed('timeout'), timed('timeout'), timed('correct'), timed('correct')], NOW).flagged).toBe(false);
    expect(pacing([timed('timeout'), timed('timeout'), timed('correct'), timed('correct'), timed('incorrect')], NOW).flagged).toBe(true);
    expect(pacing([timed('timeout'), timed('correct'), timed('correct'), timed('correct'), timed('correct')], NOW).flagged).toBe(false);
    const untimed = [0, 1, 2, 3, 4].map(() => att(ids[0], 'timeout', NOW - DAY, { t: false }));
    expect(pacing([...untimed, att(ids[1], 'timeout')], NOW).timedRounds).toBe(0);
  });
  it('median over answered timed rounds only', () => {
    const h = [10, 20, 30].map((s) => att(ids[0], 'correct', NOW - DAY, { t: true, ms: s * 1000 }));
    h.push(att(ids[1], 'timeout', NOW - DAY, { t: true, ms: 90_000 }), att(ids[2], 'incorrect', NOW - DAY, { t: false, ms: 1 }));
    expect(pacing(h, NOW).medianAnsweredMs).toBe(20_000);
    expect(pacing([], NOW).medianAnsweredMs).toBeNull();
  });
});

describe('totals and recent dives reconcile with the raw records', () => {
  const ids = QUESTIONS.map((q) => q.id);
  const run = (id: string, outs: Outcome[], at: number, m: Attempt['m'] = 'explorer') =>
    outs.map((o, i): Attempt => ({ k: `${id}:${i}`, q: ids[i], o, at: at + i, m, t: true, ms: 1000 }));
  const h = [
    ...run('a', ['correct', 'correct', 'correct', 'correct', 'incorrect', 'skipped', 'timeout'], NOW - 2 * DAY, 'daily'),
    ...run('b', ['correct', 'incorrect'], NOW - DAY, 'focus'),
    ...run('old', ['correct'], NOW - 40 * DAY),
  ];
  it('window totals', () => {
    expect(windowTotals(h, NOW)).toEqual({ dives: 2, rounds: 9, answered: 7, correct: 5, accuracy: 5 / 7, skipped: 1, timeouts: 1 });
    expect(windowTotals([], NOW).accuracy).toBeNull();
  });
  it('recent dives newest first, with mode, score and depth; run ids containing ":" handled', () => {
    const d = recentDives([...h, ...run('x:y', ['correct'], NOW)]);
    expect(d.map((x) => x.runId)).toEqual(['x:y', 'b', 'a', 'old']);
    expect(d[2]).toMatchObject({ mode: 'daily', correct: 4, total: 7, depth: 4000 });
    expect(d[1]).toMatchObject({ mode: 'focus', correct: 1, total: 2 });
  });
});
