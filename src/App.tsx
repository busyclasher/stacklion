import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { playSfx } from './audio/sfx';
import { DepthGauge, DepthReadout, OxygenMeter, RoundPips } from './components/Hud';
import { FeedbackPanel } from './components/FeedbackPanel';
import { Landing, type DailyStatus } from './components/Landing';
import { OceanCanvas } from './components/OceanCanvas';
import { QuestionPanel } from './components/QuestionPanel';
import { Results } from './components/Results';
import { BANK_VERSION, getQuestion, hasQuestion, QUESTIONS } from './content/questions';
import { DESCENT_MS, totals } from './game/constants';
import { dailySeed, selectQuestions, utcDateKey } from './game/daily';
import { createRun, recoverRun, reduceRun, type RunAction } from './game/reducer';
import { dailyStreak, loadSave, withCompletedDaily, writeSave, type SaveData, type Settings } from './game/storage';
import type { Run, RoundResult } from './game/types';
import type { SceneLayout } from './art/scene';

type View =
  | { kind: 'landing' }
  | { kind: 'run' }
  | { kind: 'record'; results: RoundResult[]; dateKey: string };

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

function usePrefersReducedMotion() {
  const [v, setV] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setV(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return v;
}

/** Initial load: drop dailies from earlier days and anything the current bank doesn't contain. */
function initialSave(): { save: SaveData; available: boolean } {
  const { save, available } = loadSave();
  const today = utcDateKey(Date.now());
  const a = save.activeDaily;
  if (a && (a.dateKey !== today || !a.questionIds.every(hasQuestion))) save.activeDaily = null;
  for (const [k, rec] of Object.entries(save.dailies)) if (!rec.questionIds.every(hasQuestion)) delete save.dailies[k];
  return { save, available };
}

export default function App() {
  const [{ save, available }, setStore] = useState(initialSave);
  const [run, setRun] = useState<Run | null>(null);
  const [view, setView] = useState<View>({ kind: 'landing' });
  const [pulse, setPulse] = useState<{ kind: 'correct' | 'wrong'; n: number } | null>(null);
  const [layout, setLayout] = useState<SceneLayout>({ anchorX: 0.5, anchorY: 0.45 });
  const runRef = useRef<Run | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;
  const slotRef = useRef<HTMLDivElement>(null);
  const exitDialog = useRef<HTMLDialogElement>(null);
  const systemReduced = usePrefersReducedMotion();
  const reduceMotion = systemReduced || save.settings.reduceMotion;
  const sound = save.settings.sound;
  const today = utcDateKey(Date.now());

  const persist = useCallback((next: SaveData) => {
    writeSave(next);
    setStore((s) => ({ ...s, save: next }));
  }, []);

  // ── run transitions ──
  const apply = useCallback(
    (action: RunAction) => {
      const cur = runRef.current;
      if (!cur) return;
      const next = reduceRun(cur, action, getQuestion);
      if (next === cur) return; // stale, duplicate or out-of-phase event
      runRef.current = next;
      setRun(next);

      if (cur.phase === 'question' && next.phase === 'feedback') {
        const o = next.results[next.results.length - 1].outcome;
        if (o === 'correct') {
          setPulse((p) => ({ kind: 'correct', n: (p?.n ?? 0) + 1 }));
          playSfx('correct', sound);
        } else if (o !== 'skipped') {
          setPulse((p) => ({ kind: 'wrong', n: (p?.n ?? 0) + 1 }));
          playSfx('wrong', sound);
        }
      }
      if (next.phase === 'descending') playSfx('descend', sound);
      if (next.phase === 'results') playSfx('results', sound);

      if (next.mode === 'daily') {
        const s = saveRef.current;
        persist(next.phase === 'results' ? withCompletedDaily(s, next) : { ...s, activeDaily: next });
      }
    },
    [persist, sound],
  );

  const act = useCallback(
    (type: 'submit' | 'skip' | 'continue', answer = '') => {
      const cur = runRef.current;
      if (!cur) return;
      const base = { runId: cur.id, roundIndex: cur.roundIndex, now: Date.now() };
      apply(type === 'submit' ? { type, answer, ...base } : { type, ...base });
    },
    [apply],
  );

  const startRun = useCallback(
    (r: Run) => {
      runRef.current = r;
      setRun(r);
      setView({ kind: 'run' });
      if (r.mode === 'daily') persist({ ...saveRef.current, activeDaily: r });
    },
    [persist],
  );

  const startDaily = useCallback(() => {
    const s = saveRef.current;
    const key = utcDateKey(Date.now());
    const done = s.dailies[key];
    if (done) {
      setView({ kind: 'record', results: done.results, dateKey: key });
      return;
    }
    if (s.activeDaily && s.activeDaily.dateKey === key) {
      startRun(recoverRun(s.activeDaily, Date.now(), getQuestion));
      return;
    }
    startRun(
      createRun(
        {
          id: newId(),
          mode: 'daily',
          dateKey: key,
          bankVersion: BANK_VERSION,
          questionIds: selectQuestions(QUESTIONS, dailySeed(key, BANK_VERSION)),
          timed: true,
          now: Date.now(),
        },
        getQuestion,
      ),
    );
  }, [startRun]);

  const startPractice = useCallback(() => {
    startRun(
      createRun(
        {
          id: newId(),
          mode: 'practice',
          dateKey: null,
          bankVersion: BANK_VERSION,
          questionIds: selectQuestions(QUESTIONS, `practice:${newId()}`),
          timed: !saveRef.current.settings.untimedPractice,
          now: Date.now(),
        },
        getQuestion,
      ),
    );
  }, [startRun]);

  const goHome = useCallback(() => {
    runRef.current = null;
    setRun(null);
    setView({ kind: 'landing' });
  }, []);

  // ── authoritative timeout ──
  useEffect(() => {
    if (!run || run.phase !== 'question' || run.deadline === null) return;
    const { id, roundIndex, deadline } = run;
    let h = 0;
    const fire = () => {
      const now = Date.now();
      if (now < deadline) {
        h = window.setTimeout(fire, deadline - now + 5);
        return;
      }
      apply({ type: 'timeout', runId: id, roundIndex, now });
    };
    h = window.setTimeout(fire, Math.max(0, deadline - Date.now()) + 5);
    // Background tabs throttle timers, so check again as soon as the tab is visible.
    const onVis = () => {
      if (!document.hidden && Date.now() >= deadline) fire();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearTimeout(h);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [run?.id, run?.roundIndex, run?.phase, run?.deadline, apply]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── descent → next prompt becomes interactive, then its timer starts ──
  useEffect(() => {
    if (!run || run.phase !== 'descending') return;
    const { id, roundIndex } = run;
    const h = window.setTimeout(
      () => apply({ type: 'beginRound', runId: id, roundIndex, now: Date.now() }),
      reduceMotion ? 0 : DESCENT_MS,
    );
    return () => window.clearTimeout(h);
  }, [run?.id, run?.roundIndex, run?.phase, reduceMotion, apply]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── scene: where should the diver be? ──
  const sceneDepth = useMemo(() => {
    if (view.kind === 'record') return totals(view.results).depth;
    if (!run || view.kind !== 'run') return 0;
    // During feedback the HUD already shows the new depth, but the diver descends only on Continue.
    if (run.phase === 'feedback') return totals(run.results.slice(0, run.roundIndex)).depth;
    return totals(run.results).depth;
  }, [run, view]);
  const prevDepth = useRef(sceneDepth);
  const sceneDuration = reduceMotion ? 0 : sceneDepth >= prevDepth.current ? DESCENT_MS : 1400;
  useEffect(() => {
    prevDepth.current = sceneDepth;
  }, [sceneDepth]);

  // Measure the empty slot where the diver should appear.
  useLayoutEffect(() => {
    const measure = () => {
      const el = slotRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      const ax = Math.round(((r.left + r.width / 2) / window.innerWidth) * 1000) / 1000;
      const ay = Math.round(((r.top + r.height / 2) / window.innerHeight) * 1000) / 1000;
      setLayout((l) => (l.anchorX === ax && l.anchorY === ay ? l : { anchorX: ax, anchorY: ay }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (slotRef.current) ro.observe(slotRef.current);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [view.kind, run?.phase]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view.kind, run?.roundIndex]);

  const setSetting = (k: keyof Settings, v: boolean) => {
    const next = { ...saveRef.current, settings: { ...saveRef.current.settings, [k]: v } };
    persist(next);
    if (k === 'sound' && v) playSfx('select', true); // user gesture unlocks audio
  };

  const streak = dailyStreak(save, today);
  const dailyStatus: DailyStatus = save.dailies[today]
    ? { kind: 'done', depth: totals(save.dailies[today].results).depth }
    : save.activeDaily?.dateKey === today
      ? { kind: 'active', round: save.activeDaily.roundIndex + 1 }
      : { kind: 'new' };

  // ── render ──
  let screen: ReactNode;
  if (view.kind === 'landing') {
    screen = (
      <Landing
        daily={dailyStatus}
        dateKey={today}
        streak={streak}
        settings={save.settings}
        storageAvailable={available}
        diverSlot={slotRef}
        onDaily={startDaily}
        onPractice={startPractice}
        onSetting={setSetting}
      />
    );
  } else if (view.kind === 'record') {
    screen = (
      <Results
        results={view.results}
        mode="daily"
        dateKey={view.dateKey}
        streak={streak}
        diverSlot={slotRef}
        onPractice={startPractice}
        onHome={goHome}
      />
    );
  } else if (run && run.phase === 'results') {
    screen = (
      <Results
        results={run.results}
        mode={run.mode}
        dateKey={run.dateKey}
        streak={streak}
        diverSlot={slotRef}
        onPractice={startPractice}
        onHome={goHome}
      />
    );
  } else if (run) {
    const q = getQuestion(run.questionIds[run.roundIndex]);
    const earned = totals(run.results).depth;
    const result = run.phase === 'feedback' ? run.results[run.roundIndex] : null;
    const frozenLeft =
      result && run.timed ? Math.max(0, q.timeLimitSec * 1000 - result.elapsedMs) : null;
    screen = (
      <div className="game">
        <header className="hud">
          <div className="hud-row">
            <RoundPips results={run.results} current={run.roundIndex} />
            <div className="hud-xp" aria-label={`${totals(run.results).xp} XP`}>
              <span className="xp-pearl" aria-hidden="true" />
              {totals(run.results).xp} XP
            </div>
            <button type="button" className="btn btn-icon" onClick={() => exitDialog.current?.showModal()}>
              Exit
            </button>
          </div>
          <div className="hud-row">
            <DepthReadout depth={earned} />
            <OxygenMeter timed={run.timed} deadline={run.deadline} limitMs={q.timeLimitSec * 1000} frozenLeftMs={frozenLeft} />
          </div>
        </header>
        <main className="stage">
          <div className="left-col">
            <div className="diver-slot" ref={slotRef} aria-hidden="true" />
            <DepthGauge depth={earned} />
          </div>
          {run.phase === 'question' && (
            <QuestionPanel
              question={q}
              roundIndex={run.roundIndex}
              onSubmit={(a) => act('submit', a)}
              onSkip={() => act('skip')}
              onSelect={() => playSfx('select', sound)}
            />
          )}
          {run.phase === 'feedback' && result && (
            <FeedbackPanel question={q} result={result} roundIndex={run.roundIndex} onContinue={() => act('continue')} />
          )}
          {run.phase === 'descending' && (
            <section className="panel descending" aria-live="polite">
              <p className="descend-text">Descending to {earned.toLocaleString('en-US')} m…</p>
            </section>
          )}
        </main>
        <dialog
          ref={exitDialog}
          className="panel dialog"
          aria-labelledby="exit-title"
          onClick={(e) => e.target === e.currentTarget && exitDialog.current?.close()}
        >
          <h2 id="exit-title">Surface now?</h2>
          <p>
            {run.mode === 'daily'
              ? "Today's dive is saved and you can resume it from the start screen. The current question's oxygen keeps running, though."
              : 'This practice dive will be lost.'}
          </p>
          <div className="actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                exitDialog.current?.close();
                goHome();
              }}
            >
              Surface
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => exitDialog.current?.close()} autoFocus>
              Keep diving
            </button>
          </div>
        </dialog>
      </div>
    );
  }

  return (
    <>
      <OceanCanvas depth={sceneDepth} durationMs={sceneDuration} layout={layout} reduceMotion={reduceMotion} pulse={pulse} />
      <div className={`ui ${reduceMotion ? 'calm' : ''}`}>{screen}</div>
    </>
  );
}
