import { describe, expect, it } from 'vitest';
import { getQuestion, QUESTIONS } from '../content/questions';
import { dailySeed, selectQuestions, utcDateKey } from './daily';
import { createRun, reduceRun } from './reducer';
import { dailyStreak, emptySave, parseSave, withCompletedDaily, type SaveData } from './storage';
import type { Run } from './types';

function finishedDaily(dateKey: string): Run {
  const ids = selectQuestions(QUESTIONS, dailySeed(dateKey, 1));
  let run = createRun(
    { id: `d-${dateKey}`, mode: 'daily', dateKey, bankVersion: 1, questionIds: ids, timed: true, now: 1 },
    getQuestion,
  );
  let now = 1;
  for (let i = 0; i < 7; i++) {
    run = reduceRun(run, { type: 'skip', runId: run.id, roundIndex: i, now: ++now }, getQuestion);
    run = reduceRun(run, { type: 'continue', runId: run.id, roundIndex: i, now: ++now }, getQuestion);
  }
  return run;
}

describe('parseSave', () => {
  it.each([null, '', 'not json', '[]', '42', '{"version":99}', '{"version":1,"settings":"x","dailies":7}'])(
    'falls back to defaults for %s',
    (raw) => {
      expect(parseSave(raw as string | null)).toEqual(emptySave());
    },
  );

  it('keeps valid fields and drops invalid ones independently', () => {
    const good = finishedDaily('2026-11-27');
    const save = withCompletedDaily(emptySave(), good);
    const raw = JSON.stringify({
      ...save,
      settings: { sound: true, untimedPractice: 'yes', reduceMotion: true },
      activeDaily: { id: 'broken' },
      dailies: { ...save.dailies, '2026-11-26': { dateKey: '2026-11-26', results: 'bad' } },
    });
    const parsed = parseSave(raw);
    expect(parsed.settings).toEqual({ sound: true, untimedPractice: false, reduceMotion: true });
    expect(parsed.activeDaily).toBeNull();
    expect(Object.keys(parsed.dailies)).toEqual(['2026-11-27']);
  });

  it('round-trips an active daily mid-run', () => {
    const ids = selectQuestions(QUESTIONS, dailySeed('2026-11-28', 1));
    const run = createRun(
      { id: 'x', mode: 'daily', dateKey: '2026-11-28', bankVersion: 1, questionIds: ids, timed: true, now: 5 },
      getQuestion,
    );
    const save: SaveData = { ...emptySave(), activeDaily: run };
    expect(parseSave(JSON.stringify(save)).activeDaily).toEqual(run);
  });

  it('rejects a run whose phase disagrees with its result count', () => {
    const ids = selectQuestions(QUESTIONS, 'x');
    const run = createRun(
      { id: 'x', mode: 'daily', dateKey: '2026-11-28', bankVersion: 1, questionIds: ids, timed: true, now: 5 },
      getQuestion,
    );
    const tampered = { ...run, phase: 'feedback' };
    expect(parseSave(JSON.stringify({ ...emptySave(), activeDaily: tampered })).activeDaily).toBeNull();
  });
});

describe('withCompletedDaily', () => {
  it('persists idempotently', () => {
    const run = finishedDaily('2026-11-28');
    const s1 = withCompletedDaily({ ...emptySave(), activeDaily: run }, run);
    const s2 = withCompletedDaily(s1, run);
    expect(s2).toBe(s1);
    expect(s1.activeDaily).toBeNull();
    expect(s1.dailies['2026-11-28'].results).toHaveLength(7);
  });
});

describe('daily keys and streaks', () => {
  it('switches day at UTC midnight', () => {
    const before = Date.parse('2026-11-28T23:59:59.999Z');
    expect(utcDateKey(before)).toBe('2026-11-28');
    expect(utcDateKey(before + 1)).toBe('2026-11-29');
  });

  it('counts consecutive completed days', () => {
    let save = emptySave();
    for (const d of ['2026-11-25', '2026-11-26', '2026-11-27']) save = withCompletedDaily(save, finishedDaily(d));
    expect(dailyStreak(save, '2026-11-28')).toBe(3); // today not yet played
    save = withCompletedDaily(save, finishedDaily('2026-11-28'));
    expect(dailyStreak(save, '2026-11-28')).toBe(4);
    expect(dailyStreak(save, '2026-11-30')).toBe(0);
  });
});
