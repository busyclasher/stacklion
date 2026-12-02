import { useEffect, useRef, type Ref } from 'react';
import { pct, STATUS_LABEL, type DiveSummary, type Pacing, type SkillSignal, type WindowTotals } from '../game/analytics';
import { SKILL_LABEL, type Skill } from '../game/skills';
import type { Mode } from '../game/types';

const MODE_NAME: Record<Mode, string> = { daily: 'Daily', explorer: 'Explorer', focus: 'Focus', sprint: 'Sprint', recovery: 'Recovery' };
const SEGMENTS = 10;

interface Props {
  sonar: SkillSignal[];
  pacing: Pacing;
  totals: WindowTotals;
  dives: DiveSummary[];
  diverSlot: Ref<HTMLDivElement>;
  onFocus: (skill: Skill) => void;
  onUntimed: () => void;
  onExplore: () => void;
  onClear: () => void;
  onBack: () => void;
}

export function DiveLog({ sonar, pacing, totals, dives, diverSlot, onFocus, onUntimed, onExplore, onClear, onBack }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const confirm = useRef<HTMLDialogElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const empty = totals.rounds === 0;

  return (
    <main className="stage">
      <div className="left-col">
        <div className="diver-slot" ref={diverSlot} aria-hidden="true" />
      </div>
      <section className="panel log" aria-labelledby="log-title">
        <div className="log-head">
          <span className="sonar-ping" aria-hidden="true" />
          <div>
            <p className="res-kicker">Last 30 days</p>
            <h2 id="log-title" ref={heading} tabIndex={-1} className="setup-title">
              Dive Log
            </h2>
          </div>
        </div>

        {empty ? (
          <div className="log-empty">
            <p>No finished dives in the last 30 days yet. Finish any dive and your skill sonar will start to fill in.</p>
            <div className="actions">
              <button type="button" className="btn btn-primary" onClick={onExplore}>
                Start an Explorer dive
              </button>
              <button type="button" className="btn btn-ghost" onClick={onBack}>
                Back
              </button>
            </div>
          </div>
        ) : (
          <>
            <dl className="log-totals">
              <Stat k="Dives" v={totals.dives} />
              <Stat k="Answered" v={totals.answered} />
              <Stat k="Accuracy" v={totals.accuracy === null ? '—' : pct(totals.accuracy)} />
              <Stat k="Skipped" v={totals.skipped} />
              <Stat k="Out of O₂" v={totals.timeouts} />
            </dl>

            <h3 className="review-title">Skill sonar</h3>
            <p className="note">
              Uses the latest answer to each question. Skips and timeouts don't count against a skill. These are practice signals, not a
              measure of interview readiness.
            </p>
            <ul className="sonar">
              {sonar.map((s) => {
                const filled = s.accuracy === null ? 0 : Math.floor(s.accuracy * SEGMENTS + 1e-9);
                return (
                  <li key={s.skill} className={`sonar-row st-${s.status}`}>
                    <div className="sonar-top">
                      <span className="sonar-skill">{SKILL_LABEL[s.skill]}</span>
                      <span className="sonar-status">{STATUS_LABEL[s.status]}</span>
                    </div>
                    <div className="sonar-bar" aria-hidden="true">
                      {Array.from({ length: SEGMENTS }, (_, i) => (
                        <span key={i} className={i < filled ? 'on' : ''} />
                      ))}
                    </div>
                    <div className="sonar-foot">
                      <span className="sonar-detail">
                        {s.families === 0
                          ? 'No answers yet'
                          : `${s.correctFamilies} of ${s.families} question${s.families === 1 ? '' : 's'} correct · ${pct(s.accuracy!)}`}
                        {s.status === 'early' && ` · ${5 - s.families} more for a clearer signal`}
                      </span>
                      <button type="button" className="btn-link" onClick={() => onFocus(s.skill)}>
                        Focus <span className="sr-only">on {SKILL_LABEL[s.skill]}</span>→
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <h3 className="review-title">Pacing</h3>
            {pacing.flagged ? (
              <div className="recommend">
                <p className="recommend-reason">
                  {pacing.timeouts} of {pacing.timedRounds} timed rounds ran out of oxygen. That's about pacing, not knowledge.
                </p>
                <button type="button" className="btn btn-primary" onClick={onUntimed}>
                  Untimed Explorer dive →
                </button>
              </div>
            ) : (
              <p className="note">
                {pacing.timedRounds === 0
                  ? 'No timed rounds yet.'
                  : `${pacing.timeouts} of ${pacing.timedRounds} timed round${pacing.timedRounds === 1 ? '' : 's'} ran out of oxygen.`}
                {pacing.medianAnsweredMs !== null && ` Typical answer time: ${Math.round(pacing.medianAnsweredMs / 1000)} s.`}
              </p>
            )}

            <h3 className="review-title">Recent dives</h3>
            <ol className="dives">
              {dives.map((d) => (
                <li key={d.runId}>
                  <span className="dive-mode">{d.mode ? MODE_NAME[d.mode] : 'Dive'}</span>
                  <span className="dive-date">{new Date(d.at).toISOString().slice(0, 10)}</span>
                  <span className="dive-score">
                    {d.correct}/{d.total} · {d.depth.toLocaleString('en-US')} m
                  </span>
                </li>
              ))}
            </ol>

            <div className="actions">
              <button type="button" className="btn btn-ghost" onClick={onBack}>
                Back
              </button>
              <button type="button" className="btn btn-ghost btn-danger" onClick={() => confirm.current?.showModal()}>
                Clear history…
              </button>
            </div>
          </>
        )}

        <dialog ref={confirm} className="panel dialog" aria-labelledby="clear-title" onClick={(e) => e.target === e.currentTarget && confirm.current?.close()}>
          <h2 id="clear-title">Clear practice history?</h2>
          <p>This removes the Dive Log, Recovery and review schedule. Your Daily results, streak and Field Guide are kept. This can't be undone.</p>
          <div className="actions">
            <button
              type="button"
              className="btn btn-primary btn-danger-solid"
              onClick={() => {
                confirm.current?.close();
                onClear();
              }}
            >
              Clear history
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => confirm.current?.close()} autoFocus>
              Keep it
            </button>
          </div>
        </dialog>
      </section>
    </main>
  );
}

function Stat({ k, v }: { k: string; v: string | number }) {
  return (
    <div className="stat">
      <dt className="stat-k">{k}</dt>
      <dd className="stat-v">{v}</dd>
    </div>
  );
}
