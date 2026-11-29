import { describe, expect, it } from 'vitest';
import { getQuestion, QUESTIONS } from '../content/questions';
import { DIFFICULTY_SCHEDULE, rankFor, ROUNDS, totals, zoneForDepth } from './constants';
import { selectQuestions } from './daily';
import { createRun, recoverRun, reduceRun, type RunAction } from './reducer';
import type { Question, Run } from './types';

const ids = selectQuestions(QUESTIONS, 'test-seed');
const T0 = 1_000_000;

function newRun(timed = true): Run {
  return createRun(
    { id: 'run-1', mode: 'explorer', dateKey: null, bankVersion: 1, questionIds: ids, timed, now: T0 },
    getQuestion,
  );
}

const q = (run: Run): Question => getQuestion(run.questionIds[run.roundIndex]);

function correctAnswer(question: Question): string {
  return question.format === 'choice' ? String(question.answerIndex) : question.canonical;
}
function wrongAnswer(question: Question): string {
  return question.format === 'choice' ? String((question.answerIndex + 1) % question.choices.length) : 'definitely wrong';
}

type Loose = { type: RunAction['type']; now: number; answer?: string; runId?: string; roundIndex?: number };
function act(run: Run, a: Loose): Run {
  return reduceRun(run, { runId: run.id, roundIndex: run.roundIndex, ...a } as RunAction, getQuestion);
}

/** Play every round with a chooser. Descents begin instantly. */
function playAll(pattern: ('correct' | 'wrong' | 'skip' | 'timeout')[]): Run {
  let run = newRun();
  let now = T0;
  for (let i = 0; i < ROUNDS; i++) {
    expect(run.phase).toBe('question');
    const step = pattern[i];
    now += 1000;
    if (step === 'correct') run = act(run, { type: 'submit', answer: correctAnswer(q(run)), now });
    else if (step === 'wrong') run = act(run, { type: 'submit', answer: wrongAnswer(q(run)), now });
    else if (step === 'skip') run = act(run, { type: 'skip', now });
    else {
      now = run.deadline!;
      run = act(run, { type: 'timeout', now });
    }
    expect(run.phase).toBe('feedback');
    now += 500;
    run = act(run, { type: 'continue', now });
    if (run.phase === 'descending') {
      now += 700;
      run = act(run, { type: 'beginRound', now });
    }
  }
  return run;
}

describe('createRun', () => {
  it('starts round 1 with an authoritative deadline', () => {
    const run = newRun();
    expect(run.phase).toBe('question');
    expect(run.deadline).toBe(T0 + q(run).timeLimitSec * 1000);
  });
  it('untimed runs have a null deadline', () => {
    expect(newRun(false).deadline).toBeNull();
  });
  it('follows the difficulty schedule', () => {
    expect(ids.map((id) => getQuestion(id).difficulty)).toEqual([...DIFFICULTY_SCHEDULE]);
  });
});

describe('grading transitions', () => {
  it('double submit records exactly one outcome', () => {
    let run = newRun();
    const a1 = act(run, { type: 'submit', answer: correctAnswer(q(run)), now: T0 + 10 });
    const a2 = act(a1, { type: 'submit', answer: wrongAnswer(q(run)), now: T0 + 11, roundIndex: 0 });
    expect(a2).toBe(a1);
    expect(a2.results).toHaveLength(1);
    expect(a2.results[0].outcome).toBe('correct');
    run = a2;
  });

  it('Enter then click: the second submit is ignored even with a different answer', () => {
    const run = newRun();
    const r1 = act(run, { type: 'submit', answer: wrongAnswer(q(run)), now: T0 + 5 });
    const r2 = act(r1, { type: 'submit', answer: correctAnswer(q(run)), now: T0 + 6, roundIndex: 0 });
    expect(r2.results.map((r) => r.outcome)).toEqual(['incorrect']);
  });

  it('a submit exactly at the deadline is a timeout', () => {
    const run = newRun();
    const r = act(run, { type: 'submit', answer: correctAnswer(q(run)), now: run.deadline! });
    expect(r.results[0]).toMatchObject({ outcome: 'timeout', answer: null });
  });

  it('a submit 1 ms before the deadline is graded', () => {
    const run = newRun();
    const r = act(run, { type: 'submit', answer: correctAnswer(q(run)), now: run.deadline! - 1 });
    expect(r.results[0].outcome).toBe('correct');
  });

  it('an early timeout event is ignored', () => {
    const run = newRun();
    expect(act(run, { type: 'timeout', now: run.deadline! - 1 })).toBe(run);
  });

  it('a stale timeout from a previous round cannot grade the active round', () => {
    let run = newRun();
    run = act(run, { type: 'submit', answer: wrongAnswer(q(run)), now: T0 + 10 });
    run = act(run, { type: 'continue', now: T0 + 20 });
    expect(run.roundIndex).toBe(1);
    const stale = reduceRun(run, { type: 'timeout', runId: run.id, roundIndex: 0, now: T0 + 999_999 }, getQuestion);
    expect(stale).toBe(run);
  });

  it('events from another run are ignored', () => {
    const run = newRun();
    const other = reduceRun(run, { type: 'skip', runId: 'other', roundIndex: 0, now: T0 + 1 }, getQuestion);
    expect(other).toBe(run);
  });

  it('skip records skipped with no answer', () => {
    const run = act(newRun(), { type: 'skip', now: T0 + 1234 });
    expect(run.results[0]).toEqual({ questionId: ids[0], outcome: 'skipped', answer: null, elapsedMs: 1234 });
  });

  it('records the original answer text and caps elapsed time at the limit', () => {
    const run = newRun();
    const r = act(run, { type: 'timeout', now: run.deadline! + 50_000 });
    expect(r.results[0].elapsedMs).toBe(q(run).timeLimitSec * 1000);
  });

  it('untimed rounds never time out', () => {
    const run = newRun(false);
    expect(act(run, { type: 'timeout', now: T0 + 10 ** 9 })).toBe(run);
    const r = act(run, { type: 'submit', answer: correctAnswer(q(run)), now: T0 + 10 ** 9 });
    expect(r.results[0].outcome).toBe('correct');
  });
});

describe('continue and descent', () => {
  it('feedback does not consume the next round timer; descent holds the timer', () => {
    let run = newRun();
    run = act(run, { type: 'submit', answer: correctAnswer(q(run)), now: T0 + 1000 });
    run = act(run, { type: 'continue', now: T0 + 60_000 });
    expect(run.phase).toBe('descending');
    expect(run.deadline).toBeNull();
    // Nothing can grade during the descent.
    expect(act(run, { type: 'submit', answer: '0', now: T0 + 60_100 })).toBe(run);
    run = act(run, { type: 'beginRound', now: T0 + 60_700 });
    expect(run.phase).toBe('question');
    expect(run.deadline).toBe(T0 + 60_700 + q(run).timeLimitSec * 1000);
  });

  it('a miss skips the descent and starts the next timer at Continue', () => {
    let run = newRun();
    run = act(run, { type: 'submit', answer: wrongAnswer(q(run)), now: T0 + 1000 });
    run = act(run, { type: 'continue', now: T0 + 30_000 });
    expect(run.phase).toBe('question');
    expect(run.roundStartedAt).toBe(T0 + 30_000);
  });

  it('rapid double Continue advances one round only', () => {
    let run = newRun();
    run = act(run, { type: 'submit', answer: wrongAnswer(q(run)), now: T0 + 1000 });
    const c1 = act(run, { type: 'continue', now: T0 + 2000 });
    const c2 = reduceRun(c1, { type: 'continue', runId: run.id, roundIndex: 0, now: T0 + 2001 }, getQuestion);
    expect(c2).toBe(c1);
    expect(c1.roundIndex).toBe(1);
  });

  it('final Continue goes to results', () => {
    const run = playAll(Array(7).fill('wrong'));
    expect(run.phase).toBe('results');
    expect(run.completedAt).not.toBeNull();
  });
});

describe('scoring', () => {
  const cases: [string, ('correct' | 'wrong' | 'skip' | 'timeout')[], number, string, string][] = [
    ['0 correct', ['wrong', 'skip', 'timeout', 'wrong', 'skip', 'timeout', 'wrong'], 0, 'Surface Swimmer', 'surface'],
    ['3 correct', ['correct', 'wrong', 'correct', 'skip', 'correct', 'timeout', 'wrong'], 3, 'Reef Explorer', 'twilight'],
    ['6 correct', ['correct', 'correct', 'correct', 'timeout', 'correct', 'correct', 'correct'], 6, 'Abyss Navigator', 'abyss'],
    ['7 correct', Array(7).fill('correct'), 7, 'Master Diver', 'abyss'],
  ];
  for (const [label, pattern, n, rank, zone] of cases) {
    it(label, () => {
      const run = playAll(pattern);
      expect(run.results).toHaveLength(7);
      expect(new Set(run.results.map((r) => r.questionId)).size).toBe(7);
      const t = totals(run.results);
      expect(t.correct).toBe(n);
      expect(t.xp).toBe(100 * n);
      expect(t.depth).toBe(1000 * n);
      expect(rankFor(n)).toBe(rank);
      expect(zoneForDepth(t.depth).id).toBe(zone);
    });
  }

  it('zone thresholds', () => {
    expect([0, 1000, 2000, 3000, 4000, 5000, 6000, 7000].map((d) => zoneForDepth(d).id)).toEqual([
      'surface', 'reef', 'reef', 'twilight', 'twilight', 'deep', 'abyss', 'abyss',
    ]);
  });
});

describe('recoverRun (refresh)', () => {
  it('an expired question becomes a timeout instead of getting a fresh timer', () => {
    const run = newRun();
    const r = recoverRun(run, run.deadline! + 5000, getQuestion);
    expect(r.phase).toBe('feedback');
    expect(r.results[0].outcome).toBe('timeout');
  });
  it('an in-time question keeps its original deadline', () => {
    const run = newRun();
    const r = recoverRun(run, T0 + 2000, getQuestion);
    expect(r).toBe(run);
    expect(r.deadline).toBe(run.deadline);
  });
  it('a mid-descent run starts its round on recovery', () => {
    let run = newRun();
    run = act(run, { type: 'submit', answer: correctAnswer(q(run)), now: T0 + 10 });
    run = act(run, { type: 'continue', now: T0 + 20 });
    const r = recoverRun(run, T0 + 5000, getQuestion);
    expect(r.phase).toBe('question');
    expect(r.roundStartedAt).toBe(T0 + 5000);
  });
});
