/** Seconds left at which the low-oxygen cue plays: every 2 s from 10 s, then every second for the last 3. */
export const LOW_OXYGEN_CUES_S = [10, 8, 6, 4, 3, 2, 1] as const;

/** A cue that fires this late (tab throttled or asleep) is dropped, so cues never stack up on resume. */
export const CUE_LATE_TOLERANCE_MS = 400;

/** Delays (ms from now) for the cues still ahead of a deadline. */
export function lowOxygenCueDelays(deadline: number, now: number): number[] {
  return LOW_OXYGEN_CUES_S.map((s) => deadline - s * 1000 - now).filter((d) => d >= 0);
}
