import { DEPTH_PER_CORRECT, ROUNDS, type ZoneId } from './constants';
import type { Attempt } from './history';
import type { RoundResult } from './types';

/** Sprite names drawn by the art layer (see components/FieldGuide.tsx). The game layer never imports art. */
export type GuideSprite =
  | 'boat'
  | 'fishA'
  | 'fishB'
  | 'fishC'
  | 'coralBranch'
  | 'coralBrain'
  | 'sponge'
  | 'anemone'
  | 'turtle'
  | 'jelly'
  | 'seaFan'
  | 'starfish'
  | 'lanternfish'
  | 'squid'
  | 'vent'
  | 'tubeWorms'
  | 'angler'
  | 'chest';

export interface GuideEntry {
  id: string;
  name: string;
  zone: ZoneId;
  /** Earned depth (m) a single dive must reach to log this entry. Matches where it appears in the scene. */
  depth: number;
  sprite: GuideSprite;
  kind: 'wildlife' | 'landmark' | 'reward';
  /** A short real-world note. The game's depths are stylised; facts describe the real animal, not its game depth. */
  fact: string;
}

export const FIELD_GUIDE: readonly GuideEntry[] = [
  { id: 'boat', name: 'Dive boat', zone: 'surface', depth: 0, sprite: 'boat', kind: 'landmark', fact: 'Every dive starts and ends here.' },

  { id: 'clownfish', name: 'Clownfish', zone: 'reef', depth: 1000, sprite: 'fishA', kind: 'wildlife', fact: 'Lives among sea anemone tentacles. A mucus coat helps protect it from their stings.' },
  { id: 'blue-tang', name: 'Blue tang', zone: 'reef', depth: 1000, sprite: 'fishB', kind: 'wildlife', fact: 'A surgeonfish. The family is named for the sharp spine at the base of its tail.' },
  { id: 'anthias', name: 'Anthias', zone: 'reef', depth: 1000, sprite: 'fishC', kind: 'wildlife', fact: 'Schools over reefs. Many species start life female, and some later change to male.' },
  { id: 'branch-coral', name: 'Branching coral', zone: 'reef', depth: 1000, sprite: 'coralBranch', kind: 'wildlife', fact: 'Built by thousands of tiny polyps that lay down calcium carbonate skeletons.' },
  { id: 'brain-coral', name: 'Brain coral', zone: 'reef', depth: 1000, sprite: 'coralBrain', kind: 'wildlife', fact: 'Grows slowly. Large colonies can be hundreds of years old.' },
  { id: 'tube-sponge', name: 'Tube sponge', zone: 'reef', depth: 1000, sprite: 'sponge', kind: 'wildlife', fact: 'An animal with no organs. It pumps water through its body to filter out food.' },
  { id: 'anemone', name: 'Sea anemone', zone: 'reef', depth: 1000, sprite: 'anemone', kind: 'wildlife', fact: 'A predator that catches prey with stinging cells in its tentacles.' },
  { id: 'turtle', name: 'Green sea turtle', zone: 'reef', depth: 2000, sprite: 'turtle', kind: 'wildlife', fact: 'Breathes air, but can stay underwater for hours while resting.' },

  { id: 'jelly', name: 'Jellyfish', zone: 'twilight', depth: 3000, sprite: 'jelly', kind: 'wildlife', fact: 'Has no brain. A net of nerves coordinates its pulsing swim.' },
  { id: 'sea-fan', name: 'Sea fan', zone: 'twilight', depth: 3000, sprite: 'seaFan', kind: 'wildlife', fact: 'A soft coral that grows flat across the current to sieve food from passing water.' },
  { id: 'sea-star', name: 'Sea star', zone: 'twilight', depth: 3000, sprite: 'starfish', kind: 'wildlife', fact: 'Moves on hundreds of tiny tube feet and can regrow lost arms.' },
  { id: 'lanternfish', name: 'Lanternfish', zone: 'twilight', depth: 4000, sprite: 'lanternfish', kind: 'wildlife', fact: 'One of the most abundant deep-sea fish. Rows of light organs dot its body.' },

  { id: 'squid', name: 'Deep-sea squid', zone: 'deep', depth: 5000, sprite: 'squid', kind: 'wildlife', fact: 'Some squid glow from below to hide their silhouette from predators underneath.' },
  { id: 'vent', name: 'Hydrothermal vent', zone: 'deep', depth: 5000, sprite: 'vent', kind: 'landmark', fact: 'Releases mineral-rich water heated by volcanic rock. Whole ecosystems run on its chemicals instead of sunlight.' },
  { id: 'tube-worms', name: 'Giant tube worms', zone: 'deep', depth: 5000, sprite: 'tubeWorms', kind: 'wildlife', fact: 'Adults have no mouth or gut. Bacteria inside them turn vent chemicals into food.' },

  { id: 'angler', name: 'Anglerfish', zone: 'abyss', depth: 6000, sprite: 'angler', kind: 'wildlife', fact: 'Its glowing lure is lit by bacteria and draws prey toward its jaws.' },
  { id: 'chest', name: 'Sunken chest', zone: 'abyss', depth: 7000, sprite: 'chest', kind: 'reward', fact: 'A game reward, not wildlife: logged when one dive gets all seven answers right.' },
];

export const MAX_DEPTH = ROUNDS * DEPTH_PER_CORRECT;

/** Valid stored depth: a whole number of correct answers, 0 to 7,000 m. Anything else reads as 0. */
export function normaliseDepth(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return 0;
  return Math.min(MAX_DEPTH, Math.floor(v / DEPTH_PER_CORRECT) * DEPTH_PER_CORRECT);
}

export const runDepth = (results: readonly RoundResult[]) => results.filter((r) => r.outcome === 'correct').length * DEPTH_PER_CORRECT;

/** Deepest single dive found in stored records, for saves made before `deepest` was kept. */
export function deepestFromRecords(dailies: readonly { results: readonly RoundResult[] }[], history: readonly Attempt[]): number {
  let best = 0;
  for (const d of dailies) best = Math.max(best, runDepth(d.results));
  const perRun = new Map<string, number>();
  for (const a of history) {
    if (a.o !== 'correct') continue;
    const run = a.k.slice(0, a.k.lastIndexOf(':'));
    perRun.set(run, (perRun.get(run) ?? 0) + 1);
  }
  for (const n of perRun.values()) best = Math.max(best, n * DEPTH_PER_CORRECT);
  return normaliseDepth(best);
}

export const isLogged = (e: GuideEntry, deepest: number) => deepest >= e.depth;

/** Entries a dive logged for the first time: deeper than the old record, no deeper than the new one. */
export function newlyLogged(before: number, after: number): GuideEntry[] {
  return FIELD_GUIDE.filter((e) => e.depth > before && e.depth <= after);
}

export function guideProgress(deepest: number) {
  return { logged: FIELD_GUIDE.filter((e) => isLogged(e, deepest)).length, total: FIELD_GUIDE.length };
}
