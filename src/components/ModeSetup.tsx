import { useEffect, useRef, useState, type Ref } from 'react';
import { ROUNDS } from '../game/constants';
import type { DifficultyFilter, RecoveryPlan } from '../game/selection';
import { SKILL_LABEL, SKILLS, type Skill } from '../game/skills';
import type { PracticeMode } from '../game/types';
import { MODE_INFO, Toggle } from './Landing';

export interface ModeConfig {
  mode: PracticeMode;
  difficulty: DifficultyFilter;
  skill: Skill | null;
  timed: boolean;
}

export function defaultConfig(mode: PracticeMode, preset: { timed?: boolean; skill?: Skill } = {}): ModeConfig {
  return {
    mode,
    difficulty: 'mixed',
    skill: mode === 'focus' ? (preset.skill ?? 'complexity') : null,
    // Explorer and Recovery default to untimed, Focus to timed, Sprint is always timed.
    timed: preset.timed ?? (mode === 'focus' || mode === 'sprint'),
  };
}

const DIFFS: DifficultyFilter[] = ['mixed', 'easy', 'medium', 'hard'];
const DIFF_LABEL: Record<DifficultyFilter, string> = { mixed: 'Mixed', easy: 'Easy', medium: 'Medium', hard: 'Hard' };

interface Props {
  initial: ModeConfig;
  /** Eligible question count for a config (Explorer and Focus). */
  countFor: (c: ModeConfig) => number;
  recovery: RecoveryPlan | null;
  diverSlot: Ref<HTMLDivElement>;
  onStart: (c: ModeConfig) => void;
  onBack: () => void;
}

export function ModeSetup({ initial, countFor, recovery, diverSlot, onStart, onBack }: Props) {
  const [c, setC] = useState(initial);
  const info = MODE_INFO[c.mode];
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  const filtered = c.mode === 'explorer' || c.mode === 'focus';
  const available = filtered ? countFor(c) : c.mode === 'recovery' ? (recovery?.ids.length ?? 0) : ROUNDS;
  const length = Math.min(ROUNDS, available);
  const canStart = length > 0;

  return (
    <main className="stage">
      <div className="left-col">
        <div className="diver-slot" ref={diverSlot} aria-hidden="true" />
      </div>
      <section className="panel setup" aria-labelledby="setup-title">
        <p className="res-kicker">Practice mode</p>
        <h2 id="setup-title" ref={heading} tabIndex={-1} className="setup-title">
          {info.name}
        </h2>
        <p className="setup-blurb">{info.blurb}</p>

        {c.mode === 'focus' && (
          <fieldset className="seg">
            <legend>Skill</legend>
            {SKILLS.map((s) => (
              <Seg key={s} name="skill" label={SKILL_LABEL[s]} count={countFor({ ...c, skill: s })} checked={c.skill === s} onChange={() => setC({ ...c, skill: s })} />
            ))}
          </fieldset>
        )}

        {filtered && (
          <fieldset className="seg">
            <legend>Difficulty</legend>
            {DIFFS.map((d) => (
              <Seg key={d} name="difficulty" label={DIFF_LABEL[d]} count={countFor({ ...c, difficulty: d })} checked={c.difficulty === d} onChange={() => setC({ ...c, difficulty: d })} />
            ))}
          </fieldset>
        )}

        {c.mode === 'recovery' && recovery && (
          <div className="recovery-mix">
            <p>
              Based on <b>{recovery.evidence}</b> missed question{recovery.evidence === 1 ? '' : 's'} in the last 30 days
              {recovery.targetSkills.length > 0 && <> ({recovery.targetSkills.map((s) => SKILL_LABEL[s]).join(', ')})</>}.
            </p>
            <ul className="rules">
              <li>
                <b>{recovery.mix.review}</b> due for review{recovery.mix.review === 0 && ' (a missed question comes back the next UTC day)'}
              </li>
              <li>
                <b>{recovery.mix.target}</b> from the skills you missed
              </li>
              <li>
                <b>{recovery.mix.transfer}</b> from another skill, to check transfer
              </li>
            </ul>
          </div>
        )}

        {c.mode === 'sprint' ? (
          <ul className="rules">
            <li>
              <b>7</b> rounds, easy → hard, always timed
            </li>
            <li>No feedback, no depth and no XP until the results screen</li>
            <li>Then the full dive is revealed with every explanation</li>
          </ul>
        ) : (
          <div className="settings setup-timed">
            <Toggle label="Oxygen timer" checked={c.timed} onChange={(v) => setC({ ...c, timed: v })} />
          </div>
        )}

        <p className="note" role="status">
          {!canStart
            ? 'No questions match this choice. Pick another skill or difficulty.'
            : length < ROUNDS
              ? `Only ${available} question${available === 1 ? '' : 's'} match, so this is a short drill of ${length} (max ${(length * 100).toLocaleString('en-US')} XP).`
              : filtered
                ? `${available} questions match. Seven are picked for this dive.`
                : `${ROUNDS} questions · up to 700 XP and 7,000 m.`}
        </p>

        <div className="actions">
          <button type="button" className="btn btn-primary" disabled={!canStart} onClick={() => onStart(c)}>
            {length < ROUNDS && canStart ? `Start short drill (${length})` : 'Start dive'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onBack}>
            Back
          </button>
        </div>
      </section>
    </main>
  );
}

function Seg({ name, label, count, checked, onChange }: { name: string; label: string; count: number; checked: boolean; onChange: () => void }) {
  return (
    <label className={`seg-opt ${checked ? 'on' : ''} ${count === 0 ? 'empty' : ''}`}>
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      <span>{label}</span>
      <span className="seg-count" aria-label={`${count} questions`}>
        {count}
      </span>
    </label>
  );
}
