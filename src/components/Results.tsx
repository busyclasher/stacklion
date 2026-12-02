import { useEffect, useRef, useState, type Ref } from 'react';
import { getQuestion, hasQuestion } from '../content/questions';
import { formatDepth, rankFor, ROUNDS, totals, zoneForDepth } from '../game/constants';
import type { Recommendation } from '../game/recommend';
import { pct, runReport } from '../game/analytics';
import { correctAnswerText, displayAnswer } from '../game/grading';
import { copyText, shareText } from '../game/share';
import type { Mode, Outcome, RoundResult } from '../game/types';
import type { GuideEntry } from '../game/fieldGuide';
import { GuideSpriteIcon } from './FieldGuide';
import { DepthGauge } from './Hud';
import { PixelText } from './PixelText';
import { TOPIC_LABEL } from './QuestionPanel';

const OUTCOME: Record<Outcome, { icon: string; text: string }> = {
  correct: { icon: '✓', text: 'Correct' },
  incorrect: { icon: '✗', text: 'Incorrect' },
  timeout: { icon: '⏱', text: 'Out of oxygen' },
  skipped: { icon: '↷', text: 'Skipped' },
};

interface Props {
  results: RoundResult[];
  mode: Mode;
  /** e.g. "Daily 2026-11-29", "Focus · Complexity · Hard". */
  label: string;
  /** Extra line under the heading, e.g. the Recovery mix. */
  detail?: string | null;
  streak: number;
  diverSlot: Ref<HTMLDivElement>;
  recommendation: (Recommendation & { onClick: () => void }) | null;
  /** Field Guide entries this dive logged for the first time. */
  sightings?: readonly GuideEntry[];
  onGuide?: () => void;
  /** Restart the same practice setup. Absent for Daily. */
  onAgain?: () => void;
  onHome: () => void;
}

export function Results({ results, mode, label, detail, streak, diverSlot, recommendation, sightings = [], onGuide, onAgain, onHome }: Props) {
  const t = totals(results);
  const zone = zoneForDepth(t.depth);
  const full = results.length === ROUNDS;
  const rank = full ? rankFor(t.correct) : `Short drill (${results.length})`;
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const text = shareText(results, label);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  return (
    <main className="stage results-stage">
      <div className="left-col">
        <div className="diver-slot" ref={diverSlot} aria-hidden="true" />
        <DepthGauge depth={t.depth} />
      </div>
      <section className="panel results" aria-labelledby="res-title">
        <p className="res-kicker">{label} complete</p>
        {mode === 'sprint' && <p className="note">Sprint over. Here is how every answer was graded.</p>}
        {detail && <p className="note">{detail}</p>}
        <h2 id="res-title" ref={heading} tabIndex={-1} className="res-depth">
          <span className="sr-only">
            You reached {formatDepth(t.depth)}, {zone.name}. Rank: {rank}.
          </span>
          <PixelText text={`${t.depth.toLocaleString('en-US')} M`} className="big-depth" shadow="#5a3a00" label={null} />
        </h2>
        <p className="res-zone" aria-hidden="true">
          {zone.name}
        </p>
        <div className="res-stats">
          <div className="stat stat-rank">
            <span className="stat-k">Rank</span>
            <span className="stat-v">{rank}</span>
          </div>
          <div className="stat">
            <span className="stat-k">XP</span>
            <span className="stat-v gold">{t.xp}</span>
          </div>
          <div className="stat">
            <span className="stat-k">Correct</span>
            <span className="stat-v">
              {t.correct} / {results.length}
            </span>
          </div>
          {mode === 'daily' && streak > 0 && (
            <div className="stat">
              <span className="stat-k">Streak</span>
              <span className="stat-v">{streak} day{streak === 1 ? '' : 's'}</span>
            </div>
          )}
        </div>

        <RunReportLine results={results} />

        <div className="actions">
          <button
            type="button"
            className="btn btn-gold"
            onClick={async () => setCopyState((await copyText(text)) ? 'copied' : 'manual')}
          >
            {copyState === 'copied' ? 'Copied!' : 'Share result'}
          </button>
          {onAgain && (
            <button type="button" className="btn btn-secondary" onClick={onAgain}>
              Dive again
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={onHome}>
            Surface
          </button>
        </div>
        <p className="sr-only" aria-live="polite">
          {copyState === 'copied' ? 'Result copied to clipboard.' : ''}
        </p>
        {copyState === 'manual' && (
          <div className="manual-copy">
            <label htmlFor="share-text">The clipboard is blocked here. Select the text and copy it yourself:</label>
            <textarea id="share-text" readOnly value={text} rows={3} onFocus={(e) => e.currentTarget.select()} />
          </div>
        )}

        {recommendation && (
          <div className="recommend">
            <p className="recommend-k">Suggested next</p>
            <p className="recommend-reason">{recommendation.reason}</p>
            <button type="button" className="btn btn-primary" onClick={recommendation.onClick}>
              {recommendation.title} →
            </button>
          </div>
        )}

        {sightings.length > 0 && onGuide && (
          <div className="sightings">
            <p className="recommend-k sightings-k">
              New in your Field Guide · {sightings.length} {sightings.length === 1 ? 'entry' : 'entries'}
            </p>
            <ul className="sightings-list">
              {sightings.map((e) => (
                <li key={e.id}>
                  <GuideSpriteIcon entry={e} logged box={[40, 28]} />
                  <span>{e.name}</span>
                </li>
              ))}
            </ul>
            <button type="button" className="btn btn-ghost" onClick={onGuide}>
              Open Field Guide
            </button>
          </div>
        )}

        <h3 className="review-title">Dive log</h3>
        <ol className="review">
          {results.map((r, i) => {
            const o = OUTCOME[r.outcome];
            if (!hasQuestion(r.questionId)) {
              // History is kept even after a question is retired from the bank.
              return (
                <li key={r.questionId} className={`review-item ri-${r.outcome}`}>
                  <div className="ri-retired">
                    <span className="ri-icon" aria-hidden="true">
                      {o.icon}
                    </span>
                    <span className="ri-main">
                      <span className="ri-top">
                        Round {i + 1} · <span className="ri-outcome">{o.text}</span>
                      </span>
                      <span className="ri-prompt">This question has been retired from the bank.</span>
                    </span>
                  </div>
                </li>
              );
            }
            const q = getQuestion(r.questionId);
            return (
              <li key={r.questionId} className={`review-item ri-${r.outcome}`}>
                <details>
                  <summary>
                    <span className="ri-icon" aria-hidden="true">
                      {o.icon}
                    </span>
                    <span className="ri-main">
                      <span className="ri-top">
                        Round {i + 1} · {TOPIC_LABEL[q.topic]} · <span className="ri-outcome">{o.text}</span>
                      </span>
                      <span className="ri-prompt">{q.prompt}</span>
                    </span>
                  </summary>
                  <div className="ri-body">
                    <p>
                      <b>Your answer:</b> <span className="mono">{displayAnswer(q, r.answer)}</span>
                    </p>
                    <p>
                      <b>Correct:</b> <span className="mono ok">{correctAnswerText(q)}</span>
                    </p>
                    <p>{q.explanation}</p>
                    <p className="fb-takeaway">
                      <strong>Takeaway</strong> {q.takeaway}
                    </p>
                  </div>
                </details>
              </li>
            );
          })}
        </ol>
      </section>
    </main>
  );
}

/** Answered accuracy excludes skips and timeouts; with nothing answered it says so instead of showing 0%. */
function RunReportLine({ results }: { results: RoundResult[] }) {
  const r = runReport(results);
  const parts = [r.answered ? `Answered ${r.answered} · ${pct(r.accuracy!)} accurate` : 'No questions answered'];
  if (r.skipped) parts.push(`${r.skipped} skipped`);
  if (r.timeouts) parts.push(`${r.timeouts} out of oxygen`);
  return <p className="run-report">{parts.join(' · ')}</p>;
}
