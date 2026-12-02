import { useEffect, useRef, type Ref } from 'react';
import * as S from '../art/sprites';
import { formatDepth, ZONES, zoneForDepth } from '../game/constants';
import { FIELD_GUIDE, guideProgress, isLogged, type GuideEntry, type GuideSprite } from '../game/fieldGuide';
import { PixelSprite } from './PixelSprite';

/** Art for each entry. Typed as a full record, so a new entry without a sprite fails to compile. */
export const GUIDE_SPRITES: Record<GuideSprite, S.SpriteDef> = {
  boat: S.BOAT,
  fishA: S.FISH_A,
  fishB: S.FISH_B,
  fishC: S.FISH_C,
  coralBranch: S.CORAL_BRANCH,
  coralBrain: S.CORAL_BRAIN,
  sponge: S.SPONGE_TUBE,
  anemone: S.ANEMONE,
  turtle: S.TURTLE,
  jelly: S.JELLY_FRAMES[0],
  seaFan: S.SEA_FAN,
  starfish: S.STARFISH,
  lanternfish: S.LANTERNFISH,
  squid: S.SQUID,
  vent: S.VENT,
  tubeWorms: S.TUBE_WORMS,
  angler: S.ANGLER,
  chest: S.CHEST,
};

const SILHOUETTE = '#1d3a57';

/** Largest whole-number scale that fits the sprite in a box, so small fish and the boat sit at similar sizes. */
export function spriteScale(def: S.SpriteDef, boxW: number, boxH: number): number {
  return Math.max(1, Math.floor(Math.min(boxW / def.rows[0].length, boxH / def.rows.length)));
}

export function GuideSpriteIcon({ entry, logged, box = [64, 48] }: { entry: GuideEntry; logged: boolean; box?: [number, number] }) {
  const def = GUIDE_SPRITES[entry.sprite];
  return (
    <span className="guide-art" aria-hidden="true">
      <PixelSprite def={def} scale={spriteScale(def, box[0], box[1])} silhouette={logged ? undefined : SILHOUETTE} />
    </span>
  );
}

interface Props {
  deepest: number;
  /** Entries the dive just finished logged for the first time. */
  fresh: readonly string[];
  diverSlot: Ref<HTMLDivElement>;
  onExplore: () => void;
  onBack: () => void;
  backLabel: string;
}

export function FieldGuide({ deepest, fresh, diverSlot, onExplore, onBack, backLabel }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const { logged, total } = guideProgress(deepest);

  return (
    <main className="stage">
      <div className="left-col">
        <div className="diver-slot" ref={diverSlot} aria-hidden="true" />
      </div>
      <section className="panel log guide" aria-labelledby="guide-title">
        <p className="res-kicker">
          {logged} of {total} logged
        </p>
        <h2 id="guide-title" ref={heading} tabIndex={-1} className="setup-title">
          Field Guide
        </h2>
        <p className="note">
          {deepest > 0
            ? `Deepest single dive: ${formatDepth(deepest)}, ${zoneForDepth(deepest).name}. `
            : 'No dive has gone below the surface yet. '}
          Each correct answer takes you 1,000 m deeper. Reach a depth in one dive, in any mode, to log what lives there.
        </p>
        <div className="guide-meter" aria-hidden="true">
          {FIELD_GUIDE.map((e) => (
            <span key={e.id} className={isLogged(e, deepest) ? 'on' : ''} />
          ))}
        </div>

        {ZONES.map((z) => {
          const entries = FIELD_GUIDE.filter((e) => e.zone === z.id);
          if (!entries.length) return null;
          return (
            <section key={z.id} className={`guide-zone gz-${z.id}`} aria-labelledby={`gz-${z.id}`}>
              <h3 className="review-title" id={`gz-${z.id}`}>
                {z.name} <span className="guide-from">from {formatDepth(z.minDepth)}</span>
              </h3>
              <ul className="guide-list">
                {entries.map((e) => {
                  const on = isLogged(e, deepest);
                  const isNew = on && fresh.includes(e.id);
                  return (
                    <li key={e.id} className={`guide-card ${on ? 'is-logged' : 'is-locked'} ${isNew ? 'is-new' : ''} gk-${e.kind}`}>
                      <GuideSpriteIcon entry={e} logged={on} />
                      <div className="guide-text">
                        <p className="guide-name">
                          {on ? e.name : <span className="guide-unknown">Unknown {e.kind === 'reward' ? 'reward' : 'sighting'}</span>}
                          {isNew && <span className="chip chip-gold guide-new">New</span>}
                        </p>
                        <p className="guide-depth">{on ? `Logged at ${formatDepth(e.depth)}` : `Reach ${formatDepth(e.depth)} in one dive`}</p>
                        {on && <p className="guide-fact">{e.fact}</p>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}

        <div className="actions">
          <button type="button" className="btn btn-ghost" onClick={onBack}>
            {backLabel}
          </button>
          {logged < total && (
            <button type="button" className="btn btn-primary" onClick={onExplore}>
              Start an Explorer dive
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
