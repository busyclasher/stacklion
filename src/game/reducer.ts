import { ROUNDS } from './constants';
import { gradeAnswer } from './grading';
import type { Mode, Outcome, Question, Run } from './types';

export type QuestionLookup = (id: string) => Question;

export type RunAction =
  | { type: 'submit'; runId: string; roundIndex: number; answer: string; now: number }
  | { type: 'skip'; runId: string; roundIndex: number; now: number }
  | { type: 'timeout'; runId: string; roundIndex: number; now: number }
  | { type: 'continue'; runId: string; roundIndex: number; now: number }
  | { type: 'beginRound'; runId: string; roundIndex: number; now: number };

export interface NewRunOptions {
  id: string;
  mode: Mode;
  dateKey: string | null;
  bankVersion: number;
  questionIds: string[];
  timed: boolean;
  now: number;
}

function deadlineFor(q: Question, timed: boolean, now: number): number | null {
  return timed ? now + q.timeLimitSec * 1000 : null;
}

/** Interview Sprint hides correctness until the results screen. */
export const isDeferred = (run: Pick<Run, 'mode'>) => run.mode === 'sprint';

/** A new run starts on round 1. The first prompt is interactive straight away, so its timer starts now. */
export function createRun(o: NewRunOptions, lookup: QuestionLookup): Run {
  const n = o.questionIds.length;
  if (o.mode === 'daily' ? n !== ROUNDS : n < 1 || n > ROUNDS) throw new Error(`A dive needs ${o.mode === 'daily' ? ROUNDS : `1–${ROUNDS}`} questions`);
  if (new Set(o.questionIds).size !== n) throw new Error('Dive questions must be unique');
  const first = lookup(o.questionIds[0]);
  return {
    id: o.id,
    mode: o.mode,
    dateKey: o.dateKey,
    bankVersion: o.bankVersion,
    questionIds: o.questionIds.slice(),
    timed: o.timed,
    phase: 'question',
    roundIndex: 0,
    roundStartedAt: o.now,
    deadline: deadlineFor(first, o.timed, o.now),
    results: [],
    completedAt: null,
  };
}

function isExpired(run: Run, now: number): boolean {
  return run.deadline !== null && now >= run.deadline;
}

function record(run: Run, outcome: Outcome, answer: string | null, now: number, lookup: QuestionLookup): Run {
  const q = lookup(run.questionIds[run.roundIndex]);
  const started = run.roundStartedAt ?? now;
  const cap = run.timed ? q.timeLimitSec * 1000 : Infinity;
  const elapsedMs = Math.max(0, Math.min(now - started, cap));
  return {
    ...run,
    phase: 'feedback',
    results: [...run.results, { questionId: q.id, outcome, answer, elapsedMs }],
  };
}

/** Leave the feedback state: to results after the last round, else to the next round. */
function advance(run: Run, now: number, lookup: QuestionLookup): Run {
  if (run.roundIndex >= run.questionIds.length - 1) {
    return { ...run, phase: 'results', roundStartedAt: null, deadline: null, completedAt: now };
  }
  const next = run.roundIndex + 1;
  if (run.results[run.roundIndex]?.outcome === 'correct' && !isDeferred(run)) {
    // Depth changed: hold the timer until the descent ends.
    return { ...run, phase: 'descending', roundIndex: next, roundStartedAt: null, deadline: null };
  }
  // No descent after a miss (or in a Sprint), so the next prompt is interactive straight away.
  const q = lookup(run.questionIds[next]);
  return { ...run, phase: 'question', roundIndex: next, roundStartedAt: now, deadline: deadlineFor(q, run.timed, now) };
}

/**
 * Pure state transition. An action from another run or round, or from the wrong phase,
 * returns the same object reference, so stale timers and double submits do nothing.
 */
export function reduceRun(run: Run, action: RunAction, lookup: QuestionLookup): Run {
  if (action.runId !== run.id || action.roundIndex !== run.roundIndex) return run;

  switch (action.type) {
    case 'submit':
    case 'skip':
    case 'timeout': {
      // Question -> feedback is the only transition that grades.
      if (run.phase !== 'question' || run.results.length !== run.roundIndex) return run;
      let graded: Run;
      if (action.type === 'timeout') {
        // A timeout only counts once the deadline has really passed.
        if (!isExpired(run, action.now)) return run;
        graded = record(run, 'timeout', null, action.now, lookup);
      } else if (isExpired(run, action.now)) {
        // At or after the deadline, every submission is a timeout.
        graded = record(run, 'timeout', null, action.now, lookup);
      } else if (action.type === 'skip') {
        graded = record(run, 'skipped', null, action.now, lookup);
      } else {
        const q = lookup(run.questionIds[run.roundIndex]);
        const outcome: Outcome = gradeAnswer(q, action.answer) ? 'correct' : 'incorrect';
        graded = record(run, outcome, action.answer, action.now, lookup);
      }
      // Sprint: no feedback screen and no descent, so nothing reveals the grade before results.
      return isDeferred(run) ? advance(graded, action.now, lookup) : graded;
    }

    case 'continue': {
      if (run.phase !== 'feedback') return run;
      return advance(run, action.now, lookup);
    }
    case 'beginRound': {
      if (run.phase !== 'descending') return run;
      const q = lookup(run.questionIds[run.roundIndex]);
      return {
        ...run,
        phase: 'question',
        roundStartedAt: action.now,
        deadline: deadlineFor(q, run.timed, action.now),
      };
    }
  }
}

/**
 * Bring a run restored from storage back to a consistent state.
 * - Expired question: resolved as a timeout. A refresh never grants more time.
 * - Mid-descent: the timer had not started, so the round starts now.
 */
export function recoverRun(run: Run, now: number, lookup: QuestionLookup): Run {
  if (run.phase === 'question' && isExpired(run, now)) {
    return reduceRun(run, { type: 'timeout', runId: run.id, roundIndex: run.roundIndex, now }, lookup);
  }
  if (run.phase === 'descending') {
    return reduceRun(run, { type: 'beginRound', runId: run.id, roundIndex: run.roundIndex, now }, lookup);
  }
  return run;
}
