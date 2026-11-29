import { DIFFICULTY_SCHEDULE } from './constants';
import type { Difficulty, Question } from './types';

/** UTC calendar date: YYYY-MM-DD. */
export function utcDateKey(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

/** FNV-1a 32-bit hash: deterministic across platforms. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Mulberry32 PRNG. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], rand: () => number): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Pick one question per round so that round difficulty follows DIFFICULTY_SCHEDULE.
 * The pick depends only on the seed and the sorted IDs, so the bank's declaration order does not matter.
 */
export function selectQuestions(bank: readonly Question[], seed: string): string[] {
  const rand = rng(hashString(seed));
  const pools = new Map<Difficulty, string[]>();
  for (const d of ['easy', 'medium', 'hard'] as const) {
    const ids = bank
      .filter((q) => q.difficulty === d)
      .map((q) => q.id)
      .sort();
    pools.set(d, shuffled(ids, rand));
  }
  return DIFFICULTY_SCHEDULE.map((d) => {
    const pool = pools.get(d)!;
    const id = pool.shift();
    if (!id) throw new Error(`Not enough ${d} questions for a dive`);
    return id;
  });
}

export function dailySeed(dateKey: string, bankVersion: number): string {
  return `daily:${dateKey}:v${bankVersion}`;
}
