import { describe, expect, it } from 'vitest';
import { getQuestion, QUESTIONS } from '../content/questions';
import { zoneForDepth } from './constants';
import { dailySeed, selectQuestions } from './daily';
import { deepestFromRecords, FIELD_GUIDE, guideProgress, newlyLogged, normaliseDepth } from './fieldGuide';
import type { Attempt } from './history';
import { createRun, reduceRun } from './reducer';
import { emptySave, mergeForWrite, parseSave, withCompletedDaily, withDeepest, withHistoryCleared, withRunHistory } from './storage';
import type { Mode, Run, RoundResult } from './types';

const T = Date.UTC(2026, 10, 30, 12);

/** A finished run with exactly `correct` right answers (the rest wrong). */
function finished(id: string, mode: Mode, correct: number, rounds = 7, dateKey: string | null = null): Run {
  const ids = mode === 'daily' && dateKey ? selectQuestions(QUESTIONS, dailySeed(dateKey, 1)) : selectQuestions(QUESTIONS, id).slice(0, rounds);
  let r = createRun({ id, mode, dateKey, bankVersion: 1, questionIds: ids, timed: false, now: T }, getQuestion);
  for (let i = 0; i < ids.length; i++) {
    const q = getQuestion(ids[i]);
    const right = q.format === 'choice' ? String(q.answerIndex) : q.canonical;
    r = reduceRun(r, { type: 'submit', runId: id, roundIndex: i, answer: i < correct ? right : '\u0000wrong', now: T + i }, getQuestion);
    if (r.phase === 'feedback') r = reduceRun(r, { type: 'continue', runId: id, roundIndex: i, now: T + i }, getQuestion);
    if (r.phase === 'descending') r = reduceRun(r, { type: 'beginRound', runId: id, roundIndex: r.roundIndex, now: T + i }, getQuestion);
  }
  return r;
}

const attempt = (k: string, o: RoundResult['outcome']): Attempt => ({ k, q: 'x', o, at: T });

describe('Field Guide catalogue', () => {
  it('has unique ids, whole-1,000 m depths from 0 to 7,000 m, ordered by depth', () => {
    expect(new Set(FIELD_GUIDE.map((e) => e.id)).size).toBe(FIELD_GUIDE.length);
    for (const e of FIELD_GUIDE) {
      expect(e.depth % 1000).toBe(0);
      expect(e.depth).toBeGreaterThanOrEqual(0);
      expect(e.depth).toBeLessThanOrEqual(7000);
    }
    const depths = FIELD_GUIDE.map((e) => e.depth);
    expect(depths).toEqual([...depths].sort((a, b) => a - b));
  });

  it('files every entry under the zone its unlock depth belongs to', () => {
    for (const e of FIELD_GUIDE) expect(zoneForDepth(e.depth).id, e.id).toBe(e.zone);
  });

  it('starts with only the boat, and a perfect dive logs everything', () => {
    expect(guideProgress(0)).toEqual({ logged: 1, total: FIELD_GUIDE.length });
    expect(guideProgress(7000).logged).toBe(FIELD_GUIDE.length);
    expect(FIELD_GUIDE.filter((e) => e.depth === 7000).map((e) => e.id)).toEqual(['chest']);
  });
});

describe('normaliseDepth', () => {
  it.each([
    [undefined, 0],
    [null, 0],
    ['5000', 0],
    [NaN, 0],
    [Infinity, 0],
    [-1000, 0],
    [0, 0],
    [999, 0],
    [3500, 3000],
    [7000, 7000],
    [99_000, 7000],
  ])('%s → %s', (v, want) => expect(normaliseDepth(v)).toBe(want));
});

describe('newlyLogged', () => {
  it('returns entries deeper than the old record and no deeper than the new one', () => {
    expect(newlyLogged(0, 2000).map((e) => e.id)).toEqual([
      'clownfish',
      'blue-tang',
      'anthias',
      'branch-coral',
      'brain-coral',
      'tube-sponge',
      'anemone',
      'turtle',
    ]);
    expect(newlyLogged(3000, 4000).map((e) => e.id)).toEqual(['lanternfish']);
    expect(newlyLogged(5000, 5000)).toEqual([]);
    expect(newlyLogged(6000, 2000)).toEqual([]);
    expect(newlyLogged(0, 0)).toEqual([]); // the boat is logged from the start, never "new"
  });
});

describe('deepestFromRecords', () => {
  it('takes the best single run, counting correct rounds per run id (ids may contain colons)', () => {
    const history = [
      attempt('a:0', 'correct'),
      attempt('a:1', 'correct'),
      attempt('a:2', 'incorrect'),
      attempt('b:x:0', 'correct'),
      attempt('b:x:1', 'correct'),
      attempt('b:x:2', 'correct'),
      attempt('c:0', 'timeout'),
    ];
    expect(deepestFromRecords([], history)).toBe(3000);
  });
  it('does not add correct answers across different runs', () => {
    const history = ['r1', 'r2', 'r3', 'r4'].map((r) => attempt(`${r}:0`, 'correct'));
    expect(deepestFromRecords([], history)).toBe(1000);
  });
  it('uses completed dailies too', () => {
    const results: RoundResult[] = Array.from({ length: 7 }, (_, i) => ({ questionId: `q${i}`, outcome: i < 5 ? 'correct' : 'skipped' }) as RoundResult);
    expect(deepestFromRecords([{ results }], [])).toBe(5000);
  });
});

describe('deepest in the save', () => {
  it('is raised by a completed run in any mode, idempotently, and never lowered', () => {
    const four = finished('p4', 'explorer', 4);
    expect(four.phase).toBe('results');
    const s1 = withDeepest(emptySave(), four);
    expect(s1.deepest).toBe(4000);
    expect(withDeepest(s1, four)).toBe(s1);
    expect(withDeepest(s1, finished('p2', 'sprint', 2)).deepest).toBe(4000);
    expect(withDeepest(s1, finished('s6', 'sprint', 6)).deepest).toBe(6000);
  });

  it('ignores unfinished runs', () => {
    const r = createRun({ id: 'u', mode: 'focus', dateKey: null, bankVersion: 1, questionIds: ['e-cx-binary-search'], timed: false, now: T }, getQuestion);
    const s = emptySave();
    expect(withDeepest(s, r)).toBe(s);
  });

  it('a short drill can reach at most its own length', () => {
    expect(withDeepest(emptySave(), finished('short', 'focus', 3, 3)).deepest).toBe(3000);
  });

  it('backfills from older saves that have no deepest field', () => {
    const daily = finished('d', 'daily', 2, 7, '2026-11-28');
    const practice = finished('p', 'explorer', 5);
    const save = withRunHistory(withCompletedDaily(emptySave(), daily), practice);
    const { deepest: _drop, ...old } = save;
    expect(parseSave(JSON.stringify(old)).deepest).toBe(5000);
  });

  it('keeps a stored record deeper than what history still holds, and rejects junk', () => {
    expect(parseSave(JSON.stringify({ ...emptySave(), deepest: 6000 })).deepest).toBe(6000);
    expect(parseSave(JSON.stringify({ ...emptySave(), deepest: '7000' })).deepest).toBe(0);
    expect(parseSave(JSON.stringify({ ...emptySave(), deepest: 1e9 })).deepest).toBe(7000);
  });

  it('survives clearing practice history', () => {
    const s = withDeepest(withRunHistory(emptySave(), finished('p', 'explorer', 6)), finished('p', 'explorer', 6));
    const cleared = withHistoryCleared(s, T + 1000);
    expect(cleared.history).toEqual([]);
    expect(cleared.deepest).toBe(6000);
    expect(parseSave(JSON.stringify(cleared)).deepest).toBe(6000);
  });

  it('merges across tabs by keeping the deeper record', () => {
    const a = { ...emptySave(), deepest: 3000 };
    const b = { ...emptySave(), deepest: 5000 };
    expect(mergeForWrite(a, b).deepest).toBe(5000);
    expect(mergeForWrite(b, a).deepest).toBe(5000);
  });
});
