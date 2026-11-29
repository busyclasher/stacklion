import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Question, Topic } from '../game/types';
import { CodeBlock } from './CodeBlock';

export const TOPIC_LABEL: Record<Topic, string> = {
  complexity: 'Complexity',
  'data-structures': 'Data structures',
  patterns: 'Patterns',
  'code-trace': 'Code trace',
  'bug-hunt': 'Bug hunt',
  'edge-cases': 'Edge cases',
};

interface Props {
  question: Question;
  roundIndex: number;
  total: number;
  onSubmit: (answer: string) => void;
  onSkip: () => void;
  onSelect: () => void;
}

export function QuestionPanel({ question: q, roundIndex, total, onSubmit, onSkip, onSelect }: Props) {
  const [choice, setChoice] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [locked, setLocked] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const promptId = `prompt-${q.id}`;

  useEffect(() => {
    setChoice(null);
    setText('');
    setLocked(false);
    heading.current?.focus({ preventScroll: true });
  }, [q.id]);

  // Number keys 1–4 pick a choice, unless the player is typing in a text field.
  useEffect(() => {
    if (q.format !== 'choice') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (document.querySelector('dialog[open]')) return; // a modal is on top
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'text')) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= q.choices.length) {
        setChoice(n - 1);
        onSelect();
        document.getElementById(`${q.id}-c${n - 1}`)?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [q, onSelect]);

  const ready = q.format === 'choice' ? choice !== null : text.trim() !== '';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ready || locked) return;
    setLocked(true);
    onSubmit(q.format === 'choice' ? String(choice) : text);
  };

  return (
    <form className="panel question" onSubmit={submit} aria-labelledby={promptId}>
      <div className="q-meta">
        <span>Round {roundIndex + 1} / {total}</span>
        <span className={`diff diff-${q.difficulty}`}>{q.difficulty}</span>
        <span>{TOPIC_LABEL[q.topic]}</span>
      </div>
      <h2 id={promptId} ref={heading} tabIndex={-1} className="q-prompt">
        {q.prompt}
      </h2>
      {q.code && <CodeBlock source={q.code.source} lang={q.code.lang} />}

      {q.format === 'choice' ? (
        <div className="choices" role="radiogroup" aria-labelledby={promptId}>
          {q.choices.map((c, i) => (
            <label key={i} className={`choice ${choice === i ? 'selected' : ''}`} htmlFor={`${q.id}-c${i}`}>
              <input
                id={`${q.id}-c${i}`}
                type="radio"
                name={`answer-${q.id}`}
                value={i}
                checked={choice === i}
                disabled={locked}
                onChange={() => {
                  setChoice(i);
                  onSelect();
                }}
              />
              <span className="choice-key" aria-hidden="true">
                {i + 1}
              </span>
              <span className={`choice-text ${c.length <= 18 ? 'mono' : ''}`}>{c}</span>
            </label>
          ))}
        </div>
      ) : (
        <div className="typed">
          <label htmlFor={`${q.id}-input`} className="typed-label">
            Your answer
          </label>
          <input
            id={`${q.id}-input`}
            className="typed-input"
            type="text"
            value={text}
            disabled={locked}
            placeholder={q.placeholder}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            maxLength={60}
            onChange={(e) => setText(e.target.value)}
            onFocus={(e) => {
              const el = e.currentTarget;
              // Keep the field visible above an on-screen keyboard.
              window.setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 250);
            }}
          />
          <p className="typed-hint">
            {q.format === 'typed' && q.normalize === 'complexity'
              ? 'Big-O notation, e.g. O(n log n). Case and spaces are ignored.'
              : q.format === 'typed' && q.normalize === 'list'
                ? 'Spaces are ignored. Order matters.'
                : 'Exact value.'}
          </p>
        </div>
      )}

      <div className="actions">
        <button type="submit" className="btn btn-primary" disabled={!ready || locked}>
          Lock in answer
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={locked}
          onClick={() => {
            if (locked) return;
            setLocked(true);
            onSkip();
          }}
        >
          Skip
        </button>
      </div>
    </form>
  );
}
