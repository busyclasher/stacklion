import { useEffect, useRef, useState } from 'react';
import { formatDepth, ZONES, zoneForDepth } from '../game/constants';
import type { Outcome, RoundResult } from '../game/types';

const OUTCOME_LABEL: Record<Outcome, string> = {
  correct: 'correct',
  incorrect: 'incorrect',
  skipped: 'skipped',
  timeout: 'out of oxygen',
};

/** `neutral` (Interview Sprint) shows answered rounds without their outcome. */
export function RoundPips({ results, current, total, neutral = false }: { results: RoundResult[]; current: number; total: number; neutral?: boolean }) {
  return (
    <ol className="pips" aria-label={`Round ${Math.min(current + 1, total)} of ${total}`}>
      {Array.from({ length: total }, (_, i) => {
        const r = results[i];
        const state = r ? (neutral ? 'answered' : r.outcome) : i === current ? 'current' : 'upcoming';
        return (
          <li key={i} className={`pip pip-${state}`}>
            <span className="sr-only">
              Round {i + 1}: {r ? (neutral ? 'answered' : OUTCOME_LABEL[r.outcome]) : i === current ? 'current' : 'upcoming'}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Oxygen = time left. Reads the authoritative deadline and writes to the DOM in a rAF loop,
 * without React state per frame. Announces to screen readers once, at 10 seconds.
 */
export function OxygenMeter({
  timed,
  deadline,
  limitMs,
  frozenLeftMs,
}: {
  timed: boolean;
  /** Null while descending: the tank shows full and the timer has not started. */
  deadline: number | null;
  limitMs: number;
  /** Set during feedback: show the oxygen that was left when the round was graded. */
  frozenLeftMs: number | null;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const num = useRef<HTMLSpanElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [warned, setWarned] = useState(false);

  useEffect(() => {
    setWarned(false);
    if (!timed) return;
    let raf = 0;
    const paint = (left: number, live: boolean) => {
      const frac = Math.max(0, Math.min(1, left / limitMs));
      if (bar.current) bar.current.style.transform = `scaleX(${frac})`;
      if (num.current) num.current.textContent = `${Math.ceil(left / 1000)}s`;
      root.current?.classList.toggle('low', live && (frac <= 0.25 || left <= 10_000));
    };
    if (frozenLeftMs !== null) return paint(frozenLeftMs, false);
    if (deadline === null) return paint(limitMs, false);
    const tick = () => {
      const left = Math.max(0, deadline - Date.now());
      paint(left, true);
      if (left <= 10_000 && left > 0) setWarned(true);
      if (left > 0) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [timed, deadline, limitMs, frozenLeftMs]);

  if (!timed) {
    return (
      <div className="oxygen untimed" title="Untimed practice">
        <span className="oxygen-label">O₂</span>
        <span className="oxygen-num">∞</span>
        <span className="sr-only">Untimed round</span>
      </div>
    );
  }
  return (
    <div className="oxygen" ref={root}>
      <span className="oxygen-label" aria-hidden="true">O₂</span>
      <div className="oxygen-track" aria-hidden="true">
        <div className="oxygen-bar" ref={bar} />
      </div>
      <span className="oxygen-num" ref={num} aria-hidden="true" />
      <span className="sr-only" aria-live="polite">
        {warned ? 'Low oxygen: 10 seconds left.' : ''}
      </span>
    </div>
  );
}

export function DepthGauge({ depth }: { depth: number }) {
  const max = 7000;
  return (
    <div className="gauge" aria-hidden="true">
      <div className="gauge-track">
        {ZONES.map((z) => (
          <div key={z.id} className={`gauge-zone gz-${z.id}`} style={{ top: `${(z.minDepth / max) * 100}%` }}>
            <span>{z.name}</span>
          </div>
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="gauge-tick" style={{ top: `${(i / 7) * 100}%` }}>
            <span>{i === 0 ? '0' : `${i}k`}</span>
          </div>
        ))}
        <div className="gauge-marker" style={{ top: `${(depth / max) * 100}%` }} />
      </div>
    </div>
  );
}

export function DepthReadout({ depth }: { depth: number }) {
  return (
    <div className="readout">
      <span className="readout-depth">{formatDepth(depth)}</span>
      <span className="readout-zone">{zoneForDepth(depth).name}</span>
    </div>
  );
}
