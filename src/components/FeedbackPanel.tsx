import { useEffect, useRef } from 'react';
import { DEPTH_PER_CORRECT, formatDepth, XP_PER_CORRECT } from '../game/constants';
import { correctAnswerText, displayAnswer } from '../game/grading';
import type { Question, RoundResult } from '../game/types';
import { CodeBlock } from './CodeBlock';

const HEADLINE = {
  correct: 'Correct!',
  incorrect: 'Not quite',
  timeout: 'Out of oxygen',
  skipped: 'Skipped',
} as const;

interface Props {
  question: Question;
  result: RoundResult;
  roundIndex: number;
  total: number;
  onContinue: () => void;
}

export function FeedbackPanel({ question: q, result, roundIndex, total, onContinue }: Props) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus({ preventScroll: true });
  }, [result]);

  const last = roundIndex >= total - 1;
  const good = result.outcome === 'correct';
  const label = last ? 'See results' : good ? 'Dive deeper' : 'Next question';
  const correct = correctAnswerText(q);

  return (
    <section className={`panel feedback fb-${result.outcome}`} aria-labelledby="fb-title">
      <div className="fb-head" role="status">
        <h2 id="fb-title" className="fb-title">
          <span className="fb-icon" aria-hidden="true">
            {good ? '✓' : result.outcome === 'timeout' ? '⏱' : result.outcome === 'skipped' ? '↷' : '✗'}
          </span>
          {HEADLINE[result.outcome]}
        </h2>
        {good ? (
          <p className="fb-reward">
            +{XP_PER_CORRECT} XP · +{formatDepth(DEPTH_PER_CORRECT)}
          </p>
        ) : (
          <p className="fb-reward muted">No descent this round.</p>
        )}
      </div>

      <p className="fb-q">{q.prompt}</p>
      {q.code && <CodeBlock source={q.code.source} lang={q.code.lang} />}

      <dl className="fb-answers">
        {!good && (
          <div>
            <dt>Your answer</dt>
            <dd className="mono">{displayAnswer(q, result.answer)}</dd>
          </div>
        )}
        <div>
          <dt>{good ? 'Answer' : 'Correct answer'}</dt>
          <dd className="mono ok">{correct}</dd>
        </div>
      </dl>

      <p className="fb-explain">{q.explanation}</p>
      <p className="fb-takeaway">
        <strong>Takeaway</strong> {q.takeaway}
      </p>

      <div className="actions">
        <button ref={btn} type="button" className="btn btn-primary" onClick={onContinue}>
          {label} {!last && good ? '↓' : '→'}
        </button>
      </div>
    </section>
  );
}
