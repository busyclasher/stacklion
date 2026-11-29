import { DIFFICULTY_SCHEDULE, ROUNDS } from './constants';
import { hashString, rng } from './daily';
import { dueReviews, reviewSchedule, type Attempt } from './history';
import { SKILLS, skillOf, type Skill } from './skills';
import type { Difficulty, Question } from './types';

export type DifficultyFilter = Difficulty | 'mixed';
const DIFF_RANK: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 };
const DAY = 86_400_000;

function shuffled<T>(items: readonly T[], rand: () => number): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Unique questions matching a filter, sorted by ID so declaration order never matters. */
export function eligible(bank: readonly Question[], f: { skill?: Skill | null; difficulty: DifficultyFilter }): Question[] {
  const seen = new Set<string>();
  return bank
    .filter((q) => (f.difficulty === 'mixed' || q.difficulty === f.difficulty) && (!f.skill || skillOf(q.topic) === f.skill))
    .filter((q) => (seen.has(q.id) ? false : (seen.add(q.id), true)))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}

/**
 * Up to seven unique questions from a pool, deterministic for a seed, ordered easy → hard.
 * With seven or more mixed-difficulty candidates it follows the Daily 2/3/2 shape where it can,
 * borrowing from the nearest difficulty when one runs short. Only questions from the pool are used.
 */
export function selectDrill(pool: readonly Question[], seed: string): string[] {
  const rand = rng(hashString(seed));
  const unique = eligible(pool, { difficulty: 'mixed' });
  const byDiff = new Map<Difficulty, Question[]>();
  for (const d of ['easy', 'medium', 'hard'] as const) byDiff.set(d, shuffled(unique.filter((q) => q.difficulty === d), rand));
  const picked: Question[] = [];
  for (const want of DIFFICULTY_SCHEDULE.slice(0, Math.min(ROUNDS, unique.length))) {
    const order = (['easy', 'medium', 'hard'] as const)
      .slice()
      .sort((a, b) => Math.abs(DIFF_RANK[a] - DIFF_RANK[want]) - Math.abs(DIFF_RANK[b] - DIFF_RANK[want]) || DIFF_RANK[a] - DIFF_RANK[b]);
    const from = order.find((d) => byDiff.get(d)!.length > 0)!;
    picked.push(byDiff.get(from)!.shift()!);
  }
  return picked.sort((a, b) => DIFF_RANK[a.difficulty] - DIFF_RANK[b.difficulty]).map((q) => q.id);
}

// ───────────────────────── Recovery ─────────────────────────

export type RecoveryBucket = 'review' | 'target' | 'transfer';

export interface RecoveryPlan {
  ids: string[];
  /** Why each question was picked, by ID. */
  bucket: Record<string, RecoveryBucket>;
  mix: Record<RecoveryBucket, number>;
  /** Skills with recent misses, most misses first. */
  targetSkills: Skill[];
  /** Misses in the last 30 days behind the target choice. */
  evidence: number;
}

/** Proposed mix for a full Recovery dive. Shortfalls are filled and disclosed, never hidden. */
export const RECOVERY_MIX: Record<RecoveryBucket, number> = { review: 2, target: 4, transfer: 1 };

/**
 * Plan a Recovery dive from history, or null when there is nothing to recover from yet
 * (no misses in the last 30 days and no reviews due). Never invents a weakness.
 */
export function planRecovery(bank: readonly Question[], history: readonly Attempt[], now: number, seed: string): RecoveryPlan | null {
  const byId = new Map(bank.map((q) => [q.id, q]));
  const today = new Date(now).toISOString().slice(0, 10);
  const due = dueReviews(reviewSchedule(history), today).filter((id) => byId.has(id));

  const misses = new Map<Skill, number>();
  let evidence = 0;
  for (const a of history) {
    const q = byId.get(a.q);
    if (a.o !== 'incorrect' || !q || a.at < now - 30 * DAY) continue;
    misses.set(skillOf(q.topic), (misses.get(skillOf(q.topic)) ?? 0) + 1);
    evidence++;
  }
  let targetSkills = SKILLS.filter((s) => misses.has(s)).sort((a, b) => misses.get(b)! - misses.get(a)! || SKILLS.indexOf(a) - SKILLS.indexOf(b));
  if (!targetSkills.length) {
    if (!due.length) return null;
    targetSkills = SKILLS.filter((s) => due.some((id) => skillOf(byId.get(id)!.topic) === s));
  }

  const rand = rng(hashString(seed));
  const lastSeen = new Map<string, number>();
  for (const a of history) lastSeen.set(a.q, Math.max(lastSeen.get(a.q) ?? 0, a.at));
  const isTarget = (q: Question) => targetSkills.includes(skillOf(q.topic));
  // Unseen first (shuffled), then least recently seen. Within a group, higher-priority target skills first.
  const rankPool = (qs: Question[]) => {
    const unseen = shuffled(qs.filter((q) => !lastSeen.has(q.id)), rand);
    const seen = qs.filter((q) => lastSeen.has(q.id)).sort((a, b) => lastSeen.get(a.id)! - lastSeen.get(b.id)! || (a.id < b.id ? -1 : 1));
    const pri = (q: Question) => targetSkills.indexOf(skillOf(q.topic));
    return [...unseen.sort((a, b) => (isTarget(a) && isTarget(b) ? pri(a) - pri(b) : 0)), ...seen];
  };

  const bucket: Record<string, RecoveryBucket> = {};
  const take = (ids: string[], b: RecoveryBucket, n: number) => {
    for (const id of ids) {
      if (n <= 0 || Object.keys(bucket).length >= ROUNDS) break;
      if (bucket[id]) continue;
      bucket[id] = b;
      n--;
    }
  };
  const all = eligible(bank, { difficulty: 'mixed' });
  const targets = rankPool(all.filter(isTarget)).map((q) => q.id);
  const transfers = rankPool(all.filter((q) => !isTarget(q))).map((q) => q.id);

  take(due, 'review', RECOVERY_MIX.review);
  take(targets, 'target', RECOVERY_MIX.target);
  take(transfers, 'transfer', RECOVERY_MIX.transfer);
  // Fill any shortfall: more due reviews, then more target-skill questions, then other skills.
  take(due, 'review', ROUNDS);
  take(targets, 'target', ROUNDS);
  take(transfers, 'transfer', ROUNDS);

  const ids = Object.keys(bucket)
    .map((id) => byId.get(id)!)
    .sort((a, b) => DIFF_RANK[a.difficulty] - DIFF_RANK[b.difficulty] || (a.id < b.id ? -1 : 1))
    .map((q) => q.id);
  const mix = { review: 0, target: 0, transfer: 0 };
  for (const id of ids) mix[bucket[id]]++;
  return { ids, bucket, mix, targetSkills, evidence };
}
