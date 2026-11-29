import { totals } from './constants';
import type { Attempt } from './history';
import { SKILLS, skillOf, type Skill } from './skills';
import type { Mode, Outcome, Question, RoundResult } from './types';

const DAY = 86_400_000;
export const WINDOW_DAYS = 30;

// ───────────── one run ─────────────

export interface RunReport {
  xp: number;
  depth: number;
  correct: number;
  total: number;
  answered: number;
  /** correct / answered, or null when nothing was answered (never 0% or NaN). */
  accuracy: number | null;
  skipped: number;
  timeouts: number;
}

export function runReport(results: readonly RoundResult[]): RunReport {
  const t = totals(results);
  const count = (o: Outcome) => results.filter((r) => r.outcome === o).length;
  const answered = t.correct + count('incorrect');
  return {
    xp: t.xp,
    depth: t.depth,
    correct: t.correct,
    total: results.length,
    answered,
    accuracy: answered ? t.correct / answered : null,
    skipped: count('skipped'),
    timeouts: count('timeout'),
  };
}

/** Percent for display, rounded down so 79.9% never reads as 80%. */
export const pct = (ratio: number) => `${Math.floor(ratio * 100 + 1e-9)}%`;

// ───────────── skill sonar ─────────────

export type SkillStatus = 'unexplored' | 'early' | 'needs-practice' | 'developing' | 'strong';

export const STATUS_LABEL: Record<SkillStatus, string> = {
  unexplored: 'Unexplored',
  early: 'Early signal',
  'needs-practice': 'Needs practice',
  developing: 'Developing',
  strong: 'Strong signal',
};

export interface SkillSignal {
  skill: Skill;
  /** Distinct questions answered (correct or incorrect) in the window. Question ID is the family. */
  families: number;
  /** Of those, how many were correct the latest time they were answered. */
  correctFamilies: number;
  accuracy: number | null;
  status: SkillStatus;
}

export function statusFor(families: number, correctFamilies: number): SkillStatus {
  if (families === 0) return 'unexplored';
  if (families < 5) return 'early';
  const r = correctFamilies / families;
  return r < 0.6 ? 'needs-practice' : r < 0.8 ? 'developing' : 'strong';
}

const inWindow = (history: readonly Attempt[], now: number) => history.filter((a) => a.at >= now - WINDOW_DAYS * DAY && a.at <= now);
const isAnswered = (o: Outcome) => o === 'correct' || o === 'incorrect';

/**
 * Per primary skill, over the trailing 30 days: the latest answered outcome per distinct question.
 * Skips and timeouts are not knowledge evidence. Unknown (retired) questions are ignored.
 * History must be oldest first (as stored); for equal timestamps the later record wins.
 */
export function skillSonar(history: readonly Attempt[], lookup: (id: string) => Question | undefined, now: number): SkillSignal[] {
  const latest = new Map<string, Outcome>();
  for (const a of inWindow(history, now)) if (isAnswered(a.o) && lookup(a.q)) latest.set(a.q, a.o);
  return SKILLS.map((skill) => {
    let families = 0;
    let correctFamilies = 0;
    for (const [id, o] of latest) {
      if (skillOf(lookup(id)!.topic) !== skill) continue;
      families++;
      if (o === 'correct') correctFamilies++;
    }
    return { skill, families, correctFamilies, accuracy: families ? correctFamilies / families : null, status: statusFor(families, correctFamilies) };
  });
}

// ───────────── pacing (separate from knowledge) ─────────────

export interface Pacing {
  timedRounds: number;
  timeouts: number;
  /** Shown only with at least 5 timed rounds and 2 timeouts. */
  flagged: boolean;
  /** Median ms over answered timed rounds, or null with none. */
  medianAnsweredMs: number | null;
}

export function pacing(history: readonly Attempt[], now: number): Pacing {
  const timed = inWindow(history, now).filter((a) => a.t === true);
  const timeouts = timed.filter((a) => a.o === 'timeout').length;
  const times = timed.filter((a) => isAnswered(a.o) && typeof a.ms === 'number').map((a) => a.ms!).sort((x, y) => x - y);
  const mid = times.length >> 1;
  const median = times.length ? (times.length % 2 ? times[mid] : (times[mid - 1] + times[mid]) / 2) : null;
  return { timedRounds: timed.length, timeouts, flagged: timed.length >= 5 && timeouts >= 2, medianAnsweredMs: median };
}

// ───────────── totals and recent dives ─────────────

export interface WindowTotals {
  dives: number;
  rounds: number;
  answered: number;
  correct: number;
  accuracy: number | null;
  skipped: number;
  timeouts: number;
}

export function windowTotals(history: readonly Attempt[], now: number): WindowTotals {
  const w = inWindow(history, now);
  const correct = w.filter((a) => a.o === 'correct').length;
  const answered = w.filter((a) => isAnswered(a.o)).length;
  return {
    dives: new Set(w.map((a) => runIdOf(a.k))).size,
    rounds: w.length,
    answered,
    correct,
    accuracy: answered ? correct / answered : null,
    skipped: w.filter((a) => a.o === 'skipped').length,
    timeouts: w.filter((a) => a.o === 'timeout').length,
  };
}

export interface DiveSummary {
  runId: string;
  mode: Mode | null;
  at: number;
  correct: number;
  total: number;
  depth: number;
}

const runIdOf = (k: string) => k.slice(0, k.lastIndexOf(':'));

/** Completed dives, newest first. */
export function recentDives(history: readonly Attempt[], limit = 8): DiveSummary[] {
  const runs = new Map<string, DiveSummary>();
  for (const a of history) {
    const id = runIdOf(a.k);
    const d = runs.get(id) ?? { runId: id, mode: a.m ?? null, at: a.at, correct: 0, total: 0, depth: 0 };
    d.total++;
    if (a.o === 'correct') d.correct++;
    d.at = Math.min(d.at, a.at);
    d.depth = d.correct * 1000;
    runs.set(id, d);
  }
  return [...runs.values()].sort((a, b) => b.at - a.at || (a.runId < b.runId ? -1 : 1)).slice(0, limit);
}
