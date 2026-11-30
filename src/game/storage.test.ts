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
    expect(parsed.settings).toEqual({ sound: true, music: true, musicSet: false, ambience: false, muted: false, reduceMotion: true });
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

// ── regressions from the stress campaign (docs/qa/stress-report.md) ──
import { detectDailyConflict, mergeForWrite } from './storage';

describe('ST-P04 mergeForWrite: completed dailies are never erased by a stale writer', () => {
  it('keeps a record that exists in storage but not in the stale tab’s copy', () => {
    const done = finishedDaily('2026-11-29');
    const stored = withCompletedDaily(emptySave(), done);
    const staleTab = { ...emptySave(), activeDaily: { ...done, phase: 'feedback' as const, results: done.results.slice(0, 1), roundIndex: 0 } };
    const merged = mergeForWrite(stored, staleTab);
    expect(merged.dailies['2026-11-29']).toEqual(stored.dailies['2026-11-29']);
    expect(merged.activeDaily).toBeNull(); // no active run for a finished date
  });
  it('stored record wins over a different record for the same date', () => {
    const a = withCompletedDaily(emptySave(), finishedDaily('2026-11-29'));
    const b = { ...emptySave(), dailies: { '2026-11-29': { ...a.dailies['2026-11-29'], completedAt: 999 } } };
    expect(mergeForWrite(a, b).dailies['2026-11-29'].completedAt).toBe(a.dailies['2026-11-29'].completedAt);
  });
  it('keeps the writer’s settings and unrelated records', () => {
    const stored = withCompletedDaily(emptySave(), finishedDaily('2026-11-27'));
    const next = withCompletedDaily({ ...emptySave(), settings: { sound: true, music: false, musicSet: true, ambience: false, muted: false, reduceMotion: false } }, finishedDaily('2026-11-28'));
    const m = mergeForWrite(stored, next);
    expect(Object.keys(m.dailies).sort()).toEqual(['2026-11-27', '2026-11-28']);
    expect(m.settings.sound).toBe(true);
  });
});

describe('ST-P03/P04 detectDailyConflict', () => {
  const ids = selectQuestions(QUESTIONS, dailySeed('2026-11-29', 1));
  const mk = (id: string) =>
    createRun({ id, mode: 'daily', dateKey: '2026-11-29', bankVersion: 1, questionIds: ids, timed: true, now: 10 }, getQuestion);
  it('none when storage holds this same run at the same progress', () => {
    const r = mk('a');
    expect(detectDailyConflict({ ...emptySave(), activeDaily: r }, r)).toBeNull();
  });
  it('completed elsewhere', () => {
    const r = mk('a');
    expect(detectDailyConflict(withCompletedDaily(emptySave(), finishedDaily('2026-11-29')), r)).toBe('completed-elsewhere');
  });
  it('replaced by another run id', () => {
    expect(detectDailyConflict({ ...emptySave(), activeDaily: mk('b') }, mk('a'))).toBe('replaced-elsewhere');
  });
  it('advanced elsewhere (stored run has more results)', () => {
    const r = mk('a');
    const advanced = reduceRun(r, { type: 'skip', runId: 'a', roundIndex: 0, now: 11 }, getQuestion);
    expect(detectDailyConflict({ ...emptySave(), activeDaily: advanced }, r)).toBe('advanced-elsewhere');
  });
  it('practice runs never conflict', () => {
    const p = { ...mk('a'), mode: 'explorer' as const, dateKey: null };
    expect(detectDailyConflict({ ...emptySave(), activeDaily: mk('b') }, p)).toBeNull();
  });
});

describe('music defaults on', () => {
  it('new players and older saves (music:false without a choice) get music on', () => {
    expect(emptySave().settings.music).toBe(true);
    expect(parseSave(JSON.stringify({ ...emptySave(), settings: { sound: false, music: false } })).settings.music).toBe(true);
  });
  it('an explicit choice to turn music off is kept', () => {
    expect(parseSave(JSON.stringify({ ...emptySave(), settings: { music: false, musicSet: true } })).settings.music).toBe(false);
  });
});
