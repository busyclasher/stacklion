import type { Difficulty, RoundResult } from './types';

export const ROUNDS = 7;
export const XP_PER_CORRECT = 100;
export const DEPTH_PER_CORRECT = 1000;

/** Difficulty is fixed by the round's position in the dive. */
export const DIFFICULTY_SCHEDULE: readonly Difficulty[] = [
  'easy',
  'easy',
  'medium',
  'medium',
  'medium',
  'hard',
  'hard',
];

/** Visual-only descent length. The next timer starts once it ends. */
export const DESCENT_MS = 700;

export type ZoneId = 'surface' | 'reef' | 'twilight' | 'deep' | 'abyss';

export interface Zone {
  id: ZoneId;
  name: string;
  /** Inclusive minimum earned depth in metres. */
  minDepth: number;
}

export const ZONES: readonly Zone[] = [
  { id: 'surface', name: 'Surface', minDepth: 0 },
  { id: 'reef', name: 'Sunlit Reef', minDepth: 1000 },
  { id: 'twilight', name: 'Twilight Zone', minDepth: 3000 },
  { id: 'deep', name: 'Deep Sea', minDepth: 5000 },
  { id: 'abyss', name: 'The Abyss', minDepth: 6000 },
];

export function zoneForDepth(depth: number): Zone {
  let z = ZONES[0];
  for (const zone of ZONES) if (depth >= zone.minDepth) z = zone;
  return z;
}

export const RANKS: readonly { minCorrect: number; title: string }[] = [
  { minCorrect: 0, title: 'Surface Swimmer' },
  { minCorrect: 1, title: 'Snorkeler' },
  { minCorrect: 3, title: 'Reef Explorer' },
  { minCorrect: 5, title: 'Deep Sea Wanderer' },
  { minCorrect: 6, title: 'Abyss Navigator' },
  { minCorrect: 7, title: 'Master Diver' },
];

export function rankFor(correct: number): string {
  let r = RANKS[0].title;
  for (const rank of RANKS) if (correct >= rank.minCorrect) r = rank.title;
  return r;
}

/** Totals are always derived from results, never kept as separate counters. */
export function totals(results: readonly RoundResult[]) {
  const correct = results.filter((r) => r.outcome === 'correct').length;
  return {
    correct,
    xp: correct * XP_PER_CORRECT,
    depth: correct * DEPTH_PER_CORRECT,
  };
}

export function formatDepth(m: number): string {
  return `${m.toLocaleString('en-US')} m`;
}
