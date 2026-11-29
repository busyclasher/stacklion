import { useEffect, useRef, useState, type Ref } from 'react';
import { getQuestion, hasQuestion } from '../content/questions';
import { formatDepth, rankFor, totals, zoneForDepth } from '../game/constants';
import { correctAnswerText, displayAnswer } from '../game/grading';
import { copyText, shareText } from '../game/share';
import type { Mode, Outcome, RoundResult } from '../game/types';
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
  dateKey: string | null;
  streak: number;
  diverSlot: Ref<HTMLDivElement>;
  onPractice: () => void;
  onHome: () => void;
}

export function Results({ results, mode, dateKey, streak, diverSlot, onPractice, onHome }: Props) {
  const t = totals(results);
  const zone = zoneForDepth(t.depth);
  const rank = rankFor(t.correct);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const label = mode === 'daily' && dateKey ? `Daily ${dateKey}` : 'Practice';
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
            <span className="stat-v">{t.correct} / 7</span>
          </div>
          {mode === 'daily' && streak > 0 && (
            <div className="stat">
              <span className="stat-k">Streak</span>
              <span className="stat-v">{streak} day{streak === 1 ? '' : 's'}</span>
            </div>
          )}
        </div>

        <div className="actions">
          <button
            type="button"
            className="btn btn-gold"
            onClick={async () => setCopyState((await copyText(text)) ? 'copied' : 'manual')}
          >
            {copyState === 'copied' ? 'Copied!' : 'Share result'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onPractice}>
            {mode === 'daily' ? 'Practice dive' : 'Dive again'}
          </button>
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
