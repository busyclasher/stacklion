import { utcDateKey } from './daily';
import type { Mode, Outcome, Run } from './types';

/**
 * One graded round from a completed run (any mode). History feeds Recovery and the review
 * schedule. It never affects Daily locks, streaks or scores.
 */
export interface Attempt {
  /** `${runId}:${roundIndex}`: at most one attempt per run and round. */
  k: string;
  q: string;
  o: Outcome;
  /** Commit time (ms). Rounds of one run share their run's completion time plus the round index. */
  at: number;
  /** Mode, whether the round was timed, and time taken. Optional: older records lack them. */
  m?: Mode;
  t?: boolean;
  ms?: number;
}

export const MAX_HISTORY = 500;
const DAY = 86_400_000;

/** Attempts for a finished run. Unfinished runs produce nothing. */
export function attemptsFor(run: Run): Attempt[] {
  if (run.phase !== 'results' || run.completedAt === null) return [];
  return run.results.map((r, i) => ({
    k: `${run.id}:${i}`,
    q: r.questionId,
    o: r.outcome,
    at: run.completedAt! + i,
    m: run.mode,
    t: run.timed,
    ms: r.elapsedMs,
  }));
}

/** Union by key (another tab may have appended), oldest first, keeping the newest MAX_HISTORY. */
export function mergeHistory(a: readonly Attempt[], b: readonly Attempt[]): Attempt[] {
  const byKey = new Map<string, Attempt>();
  for (const x of a) byKey.set(x.k, x);
  for (const x of b) if (!byKey.has(x.k)) byKey.set(x.k, x);
  const all = [...byKey.values()].sort((x, y) => x.at - y.at || (x.k < y.k ? -1 : x.k > y.k ? 1 : 0));
  return all.slice(Math.max(0, all.length - MAX_HISTORY));
}

export interface ReviewItem {
  /** UTC date (YYYY-MM-DD) the question is next due. */
  due: string;
  /** 0 after a miss; 1, 2, 3 after successive on-time correct reviews. */
  step: number;
}

/** Days until the next review after a correct review that moves the item to this step. */
export const REVIEW_INTERVALS = [1, 3, 7, 14] as const;

const addDays = (key: string, n: number) => utcDateKey(Date.parse(`${key}T00:00:00Z`) + n * DAY);

/**
 * Replay history into a review schedule.
 * - Incorrect: due the next UTC day, back to step 0 (also resets a scheduled item).
 * - Correct on a scheduled item that is due: next step, due in 3 / 7 / 14 days (capped at 14).
 * - Correct on an item that is not yet due, or was never missed: no change.
 * - Skips and timeouts: no change. They are pacing signals, not knowledge failures.
 */
export function reviewSchedule(history: readonly Attempt[]): Map<string, ReviewItem> {
  const sched = new Map<string, ReviewItem>();
  for (const a of history) {
    const day = utcDateKey(a.at);
    if (a.o === 'incorrect') sched.set(a.q, { due: addDays(day, REVIEW_INTERVALS[0]), step: 0 });
    else if (a.o === 'correct') {
      const cur = sched.get(a.q);
      if (!cur || cur.due > day) continue;
      const step = Math.min(cur.step + 1, REVIEW_INTERVALS.length - 1);
      sched.set(a.q, { due: addDays(day, REVIEW_INTERVALS[step]), step });
    }
  }
  return sched;
}

/** Question IDs due on or before `today`, most overdue first, ties by ID. */
export function dueReviews(sched: Map<string, ReviewItem>, today: string): string[] {
  return [...sched]
    .filter(([, r]) => r.due <= today)
    .sort(([a, ra], [b, rb]) => (ra.due < rb.due ? -1 : ra.due > rb.due ? 1 : a < b ? -1 : 1))
    .map(([id]) => id);
}
