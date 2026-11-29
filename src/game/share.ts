import { formatDepth, rankFor, ROUNDS, totals } from './constants';
import type { Outcome, RoundResult } from './types';

const MARK: Record<Outcome, string> = { correct: '🟦', incorrect: '🟥', timeout: '⬛', skipped: '⬜' };

export function shareText(results: RoundResult[], label: string): string {
  const t = totals(results);
  return [
    `Deep Dive · ${label}`,
    results.map((r) => MARK[r.outcome]).join(''),
    [formatDepth(t.depth), results.length === ROUNDS ? rankFor(t.correct) : null, `${t.correct}/${results.length}`].filter(Boolean).join(' · '),
  ].join('\n');
}

/** Resolves true if copied. Never throws. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* denied or unavailable */
  }
  return false;
}
