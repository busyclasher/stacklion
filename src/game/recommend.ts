import { SKILL_LABEL, skillOf, type Skill } from './skills';
import type { PracticeMode, Question, RoundResult } from './types';

export interface Recommendation {
  mode: PracticeMode;
  /** Preset for the setup screen. */
  preset: { timed?: boolean; skill?: Skill };
  title: string;
  reason: string;
}

/**
 * One suggested next dive, from this run's results only, with the reason and the evidence count.
 * Never claims interview readiness, and never treats skips or timeouts as knowledge gaps.
 */
export function recommend(results: readonly RoundResult[], timed: boolean, lookup: (id: string) => Question | undefined, recoveryAvailable: boolean): Recommendation {
  const n = results.length;
  const missed = results.filter((r) => r.outcome === 'incorrect');
  const timeouts = results.filter((r) => r.outcome === 'timeout').length;
  const correct = results.filter((r) => r.outcome === 'correct').length;

  if (missed.length && recoveryAvailable) {
    const skills = [...new Set(missed.map((r) => lookup(r.questionId)).filter((q): q is Question => !!q).map((q) => SKILL_LABEL[skillOf(q.topic)]))];
    return {
      mode: 'recovery',
      preset: {},
      title: 'Recovery dive',
      reason: `You missed ${missed.length} of ${n}${skills.length ? ` (${skills.join(', ')})` : ''}. Recovery mixes those skills with questions you haven't seen.`,
    };
  }
  if (timed && timeouts >= 2) {
    return {
      mode: 'explorer',
      preset: { timed: false },
      title: 'Untimed Explorer dive',
      reason: `${timeouts} rounds ran out of oxygen. That's about pacing, not knowledge, so try one without the clock.`,
    };
  }
  if (n > 0 && correct === n) {
    return {
      mode: 'sprint',
      preset: {},
      title: 'Interview Sprint',
      reason: `${correct} of ${n} correct. A Sprint hides right and wrong until the end, like a real interview.`,
    };
  }
  return { mode: 'explorer', preset: {}, title: 'Explorer dive', reason: 'Keep exploring the whole question bank at your own pace.' };
}
