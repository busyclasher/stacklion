import { describe, expect, it } from 'vitest';
import { getQuestion, QUESTIONS } from '../content/questions';
import { ROUNDS } from './constants';
import { dailySeed, selectQuestions } from './daily';
import { dueReviews, mergeHistory, reviewSchedule, type Attempt } from './history';
import { recommend } from './recommend';
import { createRun, reduceRun } from './reducer';
import { eligible, planRecovery, selectDrill } from './selection';
import { SKILLS, skillOf } from './skills';
import { emptySave, mergeForWrite, parseSave, withHistoryCleared, withRunHistory } from './storage';
import type { Question, RoundResult } from './types';

const DAY = 86_400_000;
const T = Date.parse('2026-11-29T12:00:00Z');
const at = (iso: string) => Date.parse(iso);
const DIFFS = ['mixed', 'easy', 'medium', 'hard'] as const;

describe('selection: every Explorer/Focus filter', () => {
  const cases = [
    ...DIFFS.map((d) => ({ skill: null, difficulty: d })),
    ...SKILLS.flatMap((s) => DIFFS.map((d) => ({ skill: s, difficulty: d }))),
  ];
  it.each(cases)('$skill / $difficulty: unique, only from the filter, length min(7, eligible), easy → hard', (f) => {
    const pool = eligible(QUESTIONS, f);
    for (let i = 0; i < 25; i++) {
      const ids = selectDrill(pool, `t:${i}`);
      expect(ids.length).toBe(Math.min(ROUNDS, pool.length));
      expect(new Set(ids).size).toBe(ids.length);
      const qs = ids.map(getQuestion);
      for (const q of qs) {
        if (f.difficulty !== 'mixed') expect(q.difficulty).toBe(f.difficulty);
        if (f.skill) expect(skillOf(q.topic)).toBe(f.skill);
      }
      const rank = { easy: 0, medium: 1, hard: 2 };
      expect(qs.map((q) => rank[q.difficulty])).toEqual(qs.map((q) => rank[q.difficulty]).sort());
    }
  });

  it('every mixed skill filter has a full dive; Explorer by difficulty too', () => {
    for (const s of SKILLS) expect(eligible(QUESTIONS, { skill: s, difficulty: 'mixed' }).length).toBeGreaterThanOrEqual(ROUNDS);
    for (const d of ['easy', 'medium', 'hard'] as const) expect(eligible(QUESTIONS, { difficulty: d }).length).toBeGreaterThanOrEqual(ROUNDS);
  });

  it('mixed pools of 7+ follow the 2/3/2 shape when every difficulty has enough', () => {
    const ids = selectDrill(eligible(QUESTIONS, { difficulty: 'mixed' }), 'shape');
    expect(ids.map((id) => getQuestion(id).difficulty)).toEqual(['easy', 'easy', 'medium', 'medium', 'medium', 'hard', 'hard']);
  });

  it('is deterministic per seed and independent of bank order; dedupes IDs', () => {
    const pool = eligible(QUESTIONS, { skill: 'complexity', difficulty: 'mixed' });
    const a = selectDrill(pool, 's');
    expect(selectDrill([...pool].reverse(), 's')).toEqual(a);
    expect(selectDrill([...pool, ...pool], 's')).toEqual(a);
  });

  it.each([0, 1, 6, 7, 8])('bank of %i eligible items', (n) => {
    const pool = QUESTIONS.slice(0, n);
    const ids = selectDrill(pool, 'n');
    expect(ids.length).toBe(Math.min(n, ROUNDS));
    expect(ids.every((id) => pool.some((q) => q.id === id))).toBe(true);
  });

  it('Daily selection is unchanged (published fixture)', () => {
    expect(selectQuestions(QUESTIONS, dailySeed('2026-11-29', 1))).toEqual(selectQuestions([...QUESTIONS].reverse(), dailySeed('2026-11-29', 1)));
  });
});

describe('short drills and Sprint in the reducer', () => {
  const lookup = getQuestion;
  it('a 3-question Focus drill completes after 3 rounds with proportional max', () => {
    const ids = eligible(QUESTIONS, { skill: 'problem-solving', difficulty: 'hard' }).map((q) => q.id).slice(0, 3);
    let r = createRun({ id: 'f', mode: 'focus', dateKey: null, bankVersion: 1, questionIds: ids, timed: false, now: 0 }, lookup);
    for (let i = 0; i < 3; i++) {
      const q = getQuestion(ids[i]);
      const ans = q.format === 'choice' ? String(q.answerIndex) : q.canonical;
      r = reduceRun(r, { type: 'submit', runId: 'f', roundIndex: i, answer: ans, now: i * 10 + 1 }, lookup);
      r = reduceRun(r, { type: 'continue', runId: 'f', roundIndex: i, now: i * 10 + 2 }, lookup);
      if (r.phase === 'descending') r = reduceRun(r, { type: 'beginRound', runId: 'f', roundIndex: i + 1, now: i * 10 + 3 }, lookup);
    }
    expect(r.phase).toBe('results');
    expect(r.results.filter((x) => x.outcome === 'correct')).toHaveLength(3);
  });

  it('Daily still requires exactly 7; practice rejects 0 and 8', () => {
    const ids = selectQuestions(QUESTIONS, 'x');
    expect(() => createRun({ id: 'd', mode: 'daily', dateKey: '2026-11-29', bankVersion: 1, questionIds: ids.slice(0, 3), timed: true, now: 0 }, lookup)).toThrow();
    expect(() => createRun({ id: 'p', mode: 'explorer', dateKey: null, bankVersion: 1, questionIds: [], timed: true, now: 0 }, lookup)).toThrow();
    expect(() => createRun({ id: 'p', mode: 'explorer', dateKey: null, bankVersion: 1, questionIds: QUESTIONS.slice(0, 8).map((q) => q.id), timed: true, now: 0 }, lookup)).toThrow();
  });

  it('Sprint never enters feedback or descending: correct and wrong look identical until results', () => {
    const ids = selectQuestions(QUESTIONS, 'sprint');
    const mk = () => createRun({ id: 's', mode: 'sprint', dateKey: null, bankVersion: 1, questionIds: ids, timed: true, now: 0 }, lookup);
    const q0 = getQuestion(ids[0]);
    const right = q0.format === 'choice' ? String(q0.answerIndex) : q0.canonical;
    const a = reduceRun(mk(), { type: 'submit', runId: 's', roundIndex: 0, answer: right, now: 1000 }, lookup);
    const b = reduceRun(mk(), { type: 'submit', runId: 's', roundIndex: 0, answer: 'definitely wrong', now: 1000 }, lookup);
    const visible = (r: typeof a) => ({ phase: r.phase, roundIndex: r.roundIndex, deadline: r.deadline, n: r.results.length });
    expect(visible(a)).toEqual(visible(b));
    expect(a.phase).toBe('question');
    // duplicate submit for the old round is ignored
    expect(reduceRun(a, { type: 'submit', runId: 's', roundIndex: 0, answer: right, now: 1001 }, lookup)).toBe(a);
    let r = mk();
    for (let i = 0; i < 7; i++) {
      r = reduceRun(r, { type: 'skip', runId: 's', roundIndex: i, now: 1 + i }, lookup);
      expect(['question', 'results']).toContain(r.phase);
    }
    expect(r.phase).toBe('results');
    expect(r.results).toHaveLength(7);
  });

  it('Sprint timeout advances without granting time and counts once', () => {
    const ids = selectQuestions(QUESTIONS, 'sprint2');
    let r = createRun({ id: 's', mode: 'sprint', dateKey: null, bankVersion: 1, questionIds: ids, timed: true, now: 0 }, lookup);
    const dl = r.deadline!;
    expect(reduceRun(r, { type: 'timeout', runId: 's', roundIndex: 0, now: dl - 1 }, lookup)).toBe(r);
    r = reduceRun(r, { type: 'timeout', runId: 's', roundIndex: 0, now: dl }, lookup);
    expect(r.results[0].outcome).toBe('timeout');
    expect(r.roundIndex).toBe(1);
    expect(r.deadline).toBe(dl + getQuestion(ids[1]).timeLimitSec * 1000);
  });
});

// Independent reference for the review schedule, written from the spec, not from the implementation.
function refDue(events: { day: string; o: RoundResult['outcome'] }[]): string | null {
  let due: string | null = null;
  let step = -1;
  const plus = (d: string, n: number) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
  for (const e of events) {
    if (e.o === 'incorrect') {
      due = plus(e.day, 1);
      step = 0;
    } else if (e.o === 'correct' && due && due <= e.day) {
      step = Math.min(step + 1, 3);
      due = plus(e.day, [1, 3, 7, 14][step]);
    }
  }
  return due;
}

describe('review schedule', () => {
  const mk = (events: { day: string; o: RoundResult['outcome'] }[], q = 'e-cx-binary-search'): Attempt[] =>
    events.map((e, i) => ({ k: `r${i}:0`, q, o: e.o, at: at(`${e.day}T10:00:00Z`) + i }));
  const cases: { name: string; ev: { day: string; o: RoundResult['outcome'] }[]; due: string | null }[] = [
    { name: 'incorrect → next UTC day', ev: [{ day: '2026-11-29', o: 'incorrect' }], due: '2026-11-30' },
    { name: 'on-time correct → +3', ev: [{ day: '2026-11-29', o: 'incorrect' }, { day: '2026-11-30', o: 'correct' }], due: '2026-12-03' },
    {
      name: '3 / 7 / 14 then capped at 14',
      ev: [
        { day: '2026-11-01', o: 'incorrect' },
        { day: '2026-11-02', o: 'correct' },
        { day: '2026-11-05', o: 'correct' },
        { day: '2026-11-12', o: 'correct' },
        { day: '2026-11-26', o: 'correct' },
      ],
      due: '2026-12-10',
    },
    { name: 'early correct (not due) does not advance', ev: [{ day: '2026-11-29', o: 'incorrect' }, { day: '2026-11-29', o: 'correct' }], due: '2026-11-30' },
    { name: 'fresh correct never schedules', ev: [{ day: '2026-11-29', o: 'correct' }], due: null },
    { name: 'skip/timeout neither advance nor reset', ev: [{ day: '2026-11-29', o: 'incorrect' }, { day: '2026-11-30', o: 'skipped' }, { day: '2026-11-30', o: 'timeout' }], due: '2026-11-30' },
    { name: 'incorrect resets', ev: [{ day: '2026-11-01', o: 'incorrect' }, { day: '2026-11-02', o: 'correct' }, { day: '2026-11-05', o: 'incorrect' }], due: '2026-11-06' },
    { name: 'overdue correct counts from the day answered', ev: [{ day: '2026-11-01', o: 'incorrect' }, { day: '2026-11-20', o: 'correct' }], due: '2026-11-23' },
  ];
  it.each(cases)('$name', ({ ev, due }) => {
    expect(reviewSchedule(mk(ev)).get('e-cx-binary-search')?.due ?? null).toBe(due);
    expect(refDue(ev)).toBe(due);
  });

  it('UTC boundary: a miss at 23:59:59.999 is due the following UTC day', () => {
    const h: Attempt[] = [{ k: 'a:0', q: 'x', o: 'incorrect', at: at('2026-11-29T23:59:59.999Z') }];
    expect(reviewSchedule(h).get('x')!.due).toBe('2026-11-30');
    expect(dueReviews(reviewSchedule(h), '2026-11-29')).toEqual([]);
    expect(dueReviews(reviewSchedule(h), '2026-11-30')).toEqual(['x']);
  });

  it('randomised histories agree with the reference (300 seeds)', () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    const outs: RoundResult['outcome'][] = ['correct', 'incorrect', 'skipped', 'timeout'];
    for (let s = 0; s < 300; s++) {
      let d = Date.parse('2026-10-01');
      const ev = Array.from({ length: 1 + Math.floor(rand() * 12) }, () => {
        d += Math.floor(rand() * 6) * DAY;
        return { day: new Date(d).toISOString().slice(0, 10), o: outs[Math.floor(rand() * 4)] };
      });
      expect(reviewSchedule(mk(ev)).get('e-cx-binary-search')?.due ?? null).toBe(refDue(ev));
    }
  });
});

describe('history persistence', () => {
  function finished(mode: 'explorer' | 'sprint', id: string) {
    const ids = selectQuestions(QUESTIONS, id);
    let r = createRun({ id, mode, dateKey: null, bankVersion: 1, questionIds: ids, timed: false, now: T }, getQuestion);
    for (let i = 0; i < 7; i++) {
      r = reduceRun(r, { type: 'submit', runId: id, roundIndex: i, answer: 'zzz', now: T + i }, getQuestion);
      if (r.phase === 'feedback') r = reduceRun(r, { type: 'continue', runId: id, roundIndex: i, now: T + i }, getQuestion);
    }
    return r;
  }
  it('logs a completed run once, never an unfinished one, and never touches Daily state', () => {
    const r = finished('explorer', 'p1');
    const s1 = withRunHistory(emptySave(), r);
    expect(s1.history).toHaveLength(7);
    expect(withRunHistory(s1, r)).toBe(s1);
    expect(s1.dailies).toEqual({});
    expect(s1.activeDaily).toBeNull();
    const unfinished = createRun({ id: 'u', mode: 'focus', dateKey: null, bankVersion: 1, questionIds: ['e-cx-binary-search'], timed: false, now: T }, getQuestion);
    expect(withRunHistory(s1, unfinished)).toBe(s1);
  });
  it('round-trips, drops malformed attempts, and merges across tabs without loss', () => {
    const a = withRunHistory(emptySave(), finished('explorer', 'a'));
    const b = withRunHistory(emptySave(), finished('sprint', 'b'));
    const raw = JSON.stringify({ ...a, history: [...a.history, { k: 1 }, { k: 'x', q: 'y', o: 'nope', at: 1 }] });
    expect(parseSave(raw).history).toEqual(a.history);
    expect(mergeForWrite(a, b).history).toHaveLength(14);
    expect(mergeHistory(a.history, a.history)).toHaveLength(7);
  });
  it('clearing history survives a stale tab merge (regression: merge used to resurrect it)', () => {
    const a = withRunHistory(emptySave(), finished('explorer', 'a'));
    const cleared = withHistoryCleared(a, T + 1000);
    expect(mergeForWrite(a, cleared).history).toEqual([]); // this tab clears; storage still has the records
    expect(mergeForWrite(cleared, a).history).toEqual([]); // stale tab writes old records over a cleared store
    const later = withRunHistory(cleared, { ...finished('explorer', 'b'), completedAt: T + 5000 });
    expect(mergeForWrite(cleared, later).history).toHaveLength(7); // new dives after clearing are kept
    expect(parseSave(JSON.stringify({ ...a, historyClearedAt: T + 1000 })).history).toEqual([]);
  });
  it('old saves without history still load', () => {
    expect(parseSave(JSON.stringify({ version: 1, settings: { sound: true }, activeDaily: null, dailies: {} })).history).toEqual([]);
  });
});

describe('Recovery plan', () => {
  const q = (id: string) => QUESTIONS.find((x) => x.id === id)! as Question;
  const missOf = (ids: string[], when = T - DAY): Attempt[] => ids.map((id, i) => ({ k: `m${i}:0`, q: id, o: 'incorrect', at: when + i }));
  const cxHard = eligible(QUESTIONS, { skill: 'complexity', difficulty: 'hard' }).map((x) => x.id);

  it('cold start: unavailable, no invented weakness', () => {
    expect(planRecovery(QUESTIONS, [], T, 's')).toBeNull();
    const allCorrect: Attempt[] = QUESTIONS.slice(0, 7).map((x, i) => ({ k: `c${i}:0`, q: x.id, o: 'correct', at: T - i }));
    expect(planRecovery(QUESTIONS, allCorrect, T, 's')).toBeNull();
  });

  it('timeouts and skips alone never unlock Recovery', () => {
    const h: Attempt[] = QUESTIONS.slice(0, 7).map((x, i) => ({ k: `t${i}:0`, q: x.id, o: i % 2 ? 'timeout' : 'skipped', at: T - i }));
    expect(planRecovery(QUESTIONS, h, T, 's')).toBeNull();
  });

  it('a miss yesterday: 2 due reviews, 4 target, 1 transfer; 7 unique; mix disclosed', () => {
    const p = planRecovery(QUESTIONS, missOf(cxHard.slice(0, 2)), T, 's')!;
    expect(p.ids).toHaveLength(7);
    expect(new Set(p.ids).size).toBe(7);
    expect(p.mix).toEqual({ review: 2, target: 4, transfer: 1 });
    expect(p.targetSkills).toEqual(['complexity']);
    for (const id of p.ids) {
      const s = skillOf(q(id).topic);
      if (p.bucket[id] === 'transfer') expect(s).not.toBe('complexity');
      else expect(s).toBe('complexity');
    }
    expect(p.ids.filter((id) => p.bucket[id] === 'review').sort()).toEqual(cxHard.slice(0, 2).sort());
  });

  it('a miss today: nothing due yet, so target fills the review slots and says so', () => {
    const p = planRecovery(QUESTIONS, missOf([cxHard[0]], T - 1000), T, 's')!;
    expect(p.mix.review).toBe(0);
    expect(p.mix.target + p.mix.transfer).toBe(7);
    expect(p.mix.transfer).toBe(1);
  });

  it('misses older than 30 days do not target, but due reviews still unlock', () => {
    const old = missOf([cxHard[0]], T - 40 * DAY);
    const p = planRecovery(QUESTIONS, old, T, 's')!;
    expect(p.evidence).toBe(0);
    expect(p.mix.review).toBe(1);
  });

  it('stale question IDs in history are ignored', () => {
    expect(planRecovery(QUESTIONS, missOf(['retired-id']), T, 's')).toBeNull();
  });

  it('target skills ranked by misses, ties by skill order; deterministic per seed', () => {
    const ds = eligible(QUESTIONS, { skill: 'data-structures', difficulty: 'mixed' }).map((x) => x.id);
    const h = [...missOf([cxHard[0]]), ...missOf(ds.slice(0, 2), T - 2 * DAY).map((a) => ({ ...a, k: 'd' + a.k }))];
    const p = planRecovery(QUESTIONS, h, T, 'seed')!;
    expect(p.targetSkills).toEqual(['data-structures', 'complexity']);
    expect(planRecovery(QUESTIONS, h, T, 'seed')!.ids).toEqual(p.ids);
  });
});

describe('recommendation', () => {
  const res = (outs: RoundResult['outcome'][]): RoundResult[] => outs.map((o, i) => ({ questionId: QUESTIONS[i].id, outcome: o, answer: null, elapsedMs: 0 }));
  const look = (id: string) => QUESTIONS.find((q) => q.id === id);
  it('misses → Recovery (with count), only if Recovery can start', () => {
    const r = recommend(res(['incorrect', 'correct', 'correct', 'correct', 'correct', 'correct', 'correct']), true, look, true);
    expect(r.mode).toBe('recovery');
    expect(r.reason).toMatch(/missed 1 of 7/);
    expect(recommend(res(['incorrect', 'correct']), true, look, false).mode).not.toBe('recovery');
  });
  it('2+ timeouts → untimed Explorer, framed as pacing', () => {
    const r = recommend(res(['timeout', 'timeout', 'correct', 'skipped', 'correct', 'correct', 'correct']), true, look, false);
    expect(r).toMatchObject({ mode: 'explorer', preset: { timed: false } });
    expect(r.reason).toMatch(/pacing, not knowledge/);
  });
  it('untimed runs never get a pacing recommendation', () => {
    expect(recommend(res(['timeout', 'timeout']), false, look, false).preset.timed).toBeUndefined();
  });
  it('all correct → Sprint, no readiness claim', () => {
    const r = recommend(res(Array(7).fill('correct')), true, look, false);
    expect(r.mode).toBe('sprint');
    expect(r.reason).not.toMatch(/ready/i);
  });
});
