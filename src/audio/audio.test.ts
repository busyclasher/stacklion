import { describe, expect, it } from 'vitest';
import { ZONES } from '../game/constants';
import { ZONE_MIX } from './ambience';
import { CUE_LATE_TOLERANCE_MS, LOW_OXYGEN_CUES_S, lowOxygenCueDelays } from './oxygenCue';

describe('low-oxygen cue cadence', () => {
  it('fires at 10, 8, 6, 4, 3, 2 and 1 s left, in order', () => {
    expect(lowOxygenCueDelays(60_000, 0)).toEqual([50_000, 52_000, 54_000, 56_000, 57_000, 58_000, 59_000]);
  });
  it('only schedules cues still ahead (e.g. resumed with 5 s left)', () => {
    expect(lowOxygenCueDelays(60_000, 55_000)).toEqual([1_000, 2_000, 3_000, 4_000]);
  });
  it('nothing after the deadline, and exactly at a cue boundary the cue is kept', () => {
    expect(lowOxygenCueDelays(60_000, 60_000)).toEqual([]);
    expect(lowOxygenCueDelays(60_000, 50_000)[0]).toBe(0);
  });
  it('never more than one cue per second and at most 7 per round', () => {
    expect(LOW_OXYGEN_CUES_S.length).toBe(7);
    const d = lowOxygenCueDelays(90_000, 0);
    for (let i = 1; i < d.length; i++) expect(d[i] - d[i - 1]).toBeGreaterThanOrEqual(1000);
    expect(CUE_LATE_TOLERANCE_MS).toBeLessThan(1000);
  });
});

describe('ambience zone mix', () => {
  it('covers every zone and gets darker with depth', () => {
    const mixes = ZONES.map((z) => ZONE_MIX[z.id]);
    expect(mixes.every(Boolean)).toBe(true);
    for (let i = 1; i < mixes.length; i++) expect(mixes[i].cutoff).toBeLessThan(mixes[i - 1].cutoff);
  });
  it('levels stay quiet (bed and drone well below full scale)', () => {
    for (const m of Object.values(ZONE_MIX)) {
      expect(m.bed * (1 + m.swell)).toBeLessThan(0.1);
      expect(m.drone).toBeLessThan(0.05);
      expect(m.events.length).toBeGreaterThan(0);
      expect(m.gapMs).toBeGreaterThanOrEqual(3000);
    }
  });
});
