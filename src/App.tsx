import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ambience } from './audio/ambience';
import { music } from './audio/music';
import { CUE_LATE_TOLERANCE_MS, lowOxygenCueDelays } from './audio/oxygenCue';
import { playSfx } from './audio/sfx';
import { DepthGauge, DepthReadout, OxygenMeter, RoundPips } from './components/Hud';
import { FeedbackPanel } from './components/FeedbackPanel';
import { Landing, MODE_INFO, type DailyStatus } from './components/Landing';
import { defaultConfig, ModeSetup, type ModeConfig } from './components/ModeSetup';
import { DiveLog } from './components/DiveLog';
import { FieldGuide } from './components/FieldGuide';
import { pacing, recentDives, skillSonar, windowTotals } from './game/analytics';
import { OceanCanvas } from './components/OceanCanvas';
import { QuestionPanel } from './components/QuestionPanel';
import { Results } from './components/Results';
import { BANK_VERSION, getQuestion, hasQuestion, QUESTIONS } from './content/questions';
import { DESCENT_MS, totals, zoneForDepth } from './game/constants';
import { dailySeed, selectQuestions, utcDateKey } from './game/daily';
import { FIELD_GUIDE, guideProgress, newlyLogged, runDepth } from './game/fieldGuide';
import { createRun, isDeferred, recoverRun, reduceRun, type RunAction } from './game/reducer';
import { recommend } from './game/recommend';
import { eligible, planRecovery, selectDrill, type RecoveryPlan } from './game/selection';
import { SKILL_LABEL } from './game/skills';
import {
  dailyStreak,
  detectDailyConflict,
  loadSave,
  STORAGE_KEY,
  withCompletedDaily,
  withDeepest,
  withHistoryCleared,
  withRunHistory,
  writeSave,
  type DailyConflict,
  type SaveData,
  type Settings,
} from './game/storage';
import type { PracticeMode, Run, RoundResult } from './game/types';
import type { SceneLayout } from './art/scene';

type View =
  | { kind: 'landing' }
  | { kind: 'setup'; config: ModeConfig }
  | { kind: 'log' }
  | { kind: 'guide'; back: Exclude<View, { kind: 'guide' }> }
  | { kind: 'run' }
  | { kind: 'record'; results: RoundResult[]; dateKey: string };

/** The setup a practice run was started from, for its label and for "Dive again". */
interface PracticeSetup {
  config: ModeConfig;
  label: string;
  detail: string | null;
}

const DIFF_NAME = { mixed: 'Mixed', easy: 'Easy', medium: 'Medium', hard: 'Hard' } as const;

function setupLabel(c: ModeConfig): string {
  const parts: string[] = [MODE_INFO[c.mode].name];
  if (c.mode === 'focus' && c.skill) parts.push(SKILL_LABEL[c.skill]);
  if (c.mode === 'explorer' || c.mode === 'focus') parts.push(DIFF_NAME[c.difficulty]);
  if (c.mode !== 'sprint' && !c.timed) parts.push('Untimed');
  return parts.join(' · ');
}

function recoveryDetail(p: RecoveryPlan): string {
  return `Mix: ${p.mix.review} review · ${p.mix.target} from missed skills · ${p.mix.transfer} from another skill.`;
}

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

const CONFLICT_NOTICE: Record<Exclude<DailyConflict, null>, string> = {
  'completed-elsewhere': 'This daily dive was finished in another tab. Its result is saved.',
  'replaced-elsewhere': 'This daily dive was taken over in another tab.',
  'advanced-elsewhere': 'This daily dive moved on in another tab. Resume it here to continue from where it is now.',
};

/**
 * Initial load. A daily in progress stays pinned to the UTC date it started on, even after
 * midnight. Completed records are history and are never deleted, even if a question was retired.
 * Only an in-progress run that can no longer be played (its questions are gone) is abandoned, and the player is told.
 */
function initialSave(): { save: SaveData; available: boolean; notice: string | null } {
  const { save, available } = loadSave();
  const a = save.activeDaily;
  let notice: string | null = null;
  if (a && a.dateKey && save.dailies[a.dateKey]) save.activeDaily = null;
  else if (a && !a.questionIds.every(hasQuestion)) {
    save.activeDaily = null;
    notice = 'Your unfinished daily dive used questions that have since been retired, so it couldn’t be resumed.';
  }
  return { save, available, notice };
}

export default function App() {
  const [{ save, available, notice: initialNotice }, setStore] = useState(initialSave);
  const [notice, setNotice] = useState<string | null>(initialNotice);
  /** Date of the daily that a conflict notice refers to, so the notice can be updated if that daily is finished elsewhere. */
  const noticeDate = useRef<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [practice, setPractice] = useState<PracticeSetup | null>(null);
  const [view, setView] = useState<View>({ kind: 'landing' });
  /** Field Guide entries the latest completed run logged for the first time. */
  const [sightings, setSightings] = useState<{ runId: string; ids: string[] } | null>(null);
  const [pulse, setPulse] = useState<{ kind: 'correct' | 'wrong'; n: number } | null>(null);
  const [layout, setLayout] = useState<SceneLayout>({ anchorX: 0.5, anchorY: 0.45 });
  const runRef = useRef<Run | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;
  const slotRef = useRef<HTMLDivElement>(null);
  const exitDialog = useRef<HTMLDialogElement>(null);
  const systemReduced = usePrefersReducedMotion();
  const reduceMotion = systemReduced || save.settings.reduceMotion;
  const muted = save.settings.muted;
  const sound = save.settings.sound && !muted;
  const ambienceOn = save.settings.ambience && !muted;
  const musicOn = save.settings.music && !muted;
  const today = utcDateKey(Date.now());

  const persist = useCallback((next: SaveData) => {
    const { ok, merged } = writeSave(next);
    saveRef.current = merged;
    setStore((s) => ({ ...s, save: merged }));
    setSaveFailed(!ok);
  }, []);

  const adoptStored = useCallback(() => {
    const fresh = loadSave().save;
    saveRef.current = fresh;
    setStore((s) => ({ ...s, save: fresh }));
    return fresh;
  }, []);

  const goHome = useCallback(() => {
    runRef.current = null;
    setRun(null);
    setView({ kind: 'landing' });
  }, []);

  /** Before a daily run changes, make sure another tab hasn't already moved it on. */
  const conflictFor = useCallback(
    (cur: Run): boolean => {
      if (cur.mode !== 'daily' || !available) return false;
      const fresh = loadSave().save;
      const c = detectDailyConflict(fresh, cur);
      if (!c) return false;
      saveRef.current = fresh;
      setStore((s) => ({ ...s, save: fresh }));
      setNotice(CONFLICT_NOTICE[c]);
      noticeDate.current = cur.dateKey;
      goHome();
      return true;
    },
    [available, goHome],
  );

  // ── run transitions ──
  const apply = useCallback(
    (action: RunAction) => {
      const cur = runRef.current;
      if (!cur) return;
      const next = reduceRun(cur, action, getQuestion);
      if (next === cur) return; // stale, duplicate or out-of-phase event
      if (conflictFor(cur)) return;
      runRef.current = next;
      setRun(next);

      if (isDeferred(next) && next.results.length > cur.results.length && next.phase !== 'results') {
        // Sprint: a neutral click for every locked answer, whatever the grade.
        playSfx('select', sound);
      } else if (cur.phase === 'question' && next.phase === 'feedback') {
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

      const s = saveRef.current;
      if (next.phase === 'results') {
        const fresh = newlyLogged(s.deepest, runDepth(next.results));
        setSightings({ runId: next.id, ids: fresh.map((e) => e.id) });
      }
      if (next.mode === 'daily') {
        persist(next.phase === 'results' ? withDeepest(withRunHistory(withCompletedDaily(s, next), next), next) : { ...s, activeDaily: next });
      } else if (next.phase === 'results') {
        // Practice runs are only logged once complete, and only to history.
        persist(withDeepest(withRunHistory(s, next), next));
      }
    },
    [persist, sound, conflictFor],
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
      setNotice(null);
      noticeDate.current = null;
      setView({ kind: 'run' });
      if (r.mode === 'daily') persist({ ...saveRef.current, activeDaily: r });
    },
    [persist],
  );

  const startDaily = useCallback(() => {
    // Re-read storage: another tab may have started or finished a daily since this page loaded.
    const s = available ? adoptStored() : saveRef.current;
    const key = utcDateKey(Date.now());
    const pinned = s.activeDaily;
    if (pinned && pinned.dateKey && !s.dailies[pinned.dateKey] && pinned.questionIds.every(hasQuestion)) {
      startRun(recoverRun(pinned, Date.now(), getQuestion));
      return;
    }
    const done = s.dailies[key];
    if (done) {
      setView({ kind: 'record', results: done.results, dateKey: key });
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
  }, [startRun, available, adoptStored]);

  const openSetup = useCallback((mode: PracticeMode, preset?: Parameters<typeof defaultConfig>[1]) => {
    setNotice(null);
    setView({ kind: 'setup', config: defaultConfig(mode, preset) });
  }, []);

  /** Start a practice mode. The config, question IDs and bank version are frozen into the run. */
  const startMode = useCallback(
    (c: ModeConfig) => {
      const seed = `${c.mode}:${newId()}`;
      let ids: string[];
      let detail: string | null = null;
      if (c.mode === 'recovery') {
        const plan = planRecovery(QUESTIONS, saveRef.current.history, Date.now(), seed);
        if (!plan) return goHome();
        ids = plan.ids;
        detail = recoveryDetail(plan);
      } else if (c.mode === 'sprint') {
        ids = selectQuestions(QUESTIONS, seed);
      } else {
        ids = selectDrill(eligible(QUESTIONS, { skill: c.skill, difficulty: c.difficulty }), seed);
      }
      if (!ids.length) return;
      const timed = c.mode === 'sprint' ? true : c.timed;
      setPractice({ config: { ...c, timed }, label: setupLabel({ ...c, timed }), detail });
      startRun(
        createRun(
          { id: newId(), mode: c.mode, dateKey: null, bankVersion: BANK_VERSION, questionIds: ids, timed, now: Date.now() },
          getQuestion,
        ),
      );
    },
    [startRun, goHome],
  );

  // Another tab wrote: refresh our view of storage, and leave a daily run that moved on elsewhere.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== null && e.key !== STORAGE_KEY) return;
      const cur = runRef.current;
      if (cur && cur.mode === 'daily' && conflictFor(cur)) return;
      const fresh = adoptStored();
      if (!cur && noticeDate.current && fresh.dailies[noticeDate.current]) setNotice(CONFLICT_NOTICE['completed-elsewhere']);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [conflictFor, adoptStored]);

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

  // ── low-oxygen cue: fixed cadence in the last 10 s of a timed question only ──
  useEffect(() => {
    if (!sound || !run || run.phase !== 'question' || run.deadline === null) return;
    const deadline = run.deadline;
    const handles = lowOxygenCueDelays(deadline, Date.now()).map((delay) => {
      const due = Date.now() + delay;
      return window.setTimeout(() => {
        // Dropped if the tab is hidden or the timer fired late, so cues never pile up on resume.
        if (document.hidden || Date.now() - due > CUE_LATE_TOLERANCE_MS || Date.now() >= deadline) return;
        playSfx('lowOxygen', true);
      }, delay);
    });
    return () => handles.forEach((h) => window.clearTimeout(h));
  }, [run?.id, run?.roundIndex, run?.phase, run?.deadline, sound]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── ambience: on/off, paused while the tab is hidden ──
  useEffect(() => ambience.setEnabled(ambienceOn), [ambienceOn]);
  useEffect(() => music.setEnabled(musicOn), [musicOn]);
  useEffect(() => {
    const onVis = () => {
      ambience.setHidden(document.hidden);
      music.setHidden(document.hidden);
    };
    onVis();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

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
    // The Field Guide keeps the diver wherever the screen it was opened from left them.
    const v = view.kind === 'guide' ? view.back : view;
    if (v.kind === 'record') return totals(v.results).depth;
    if (!run || v.kind !== 'run') return 0;
    // Sprint: the diver stays put until results, so depth can't reveal a grade.
    if (isDeferred(run) && run.phase !== 'results') return 0;
    // During feedback the HUD already shows the new depth, but the diver descends only on Continue.
    if (run.phase === 'feedback') return totals(run.results.slice(0, run.roundIndex)).depth;
    return totals(run.results).depth;
  }, [run, view]);
  // Ambience follows the zone the diver is shown in (so a Sprint stays at the surface until results).
  useEffect(() => {
    const z = zoneForDepth(sceneDepth).id;
    ambience.setZone(z);
    music.setZone(z);
  }, [sceneDepth]);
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
    const cur = saveRef.current.settings;
    // Switching a sound on also lifts a mute, so the switch always does what it says.
    const settings = {
      ...cur,
      [k]: v,
      ...((k === 'sound' || k === 'ambience' || k === 'music') && v ? { muted: false } : {}),
      ...(k === 'music' ? { musicSet: true } : {}),
    };
    persist({ ...saveRef.current, settings });
    // Start audio inside the user gesture so browsers allow it.
    if (k === 'sound' && v) playSfx('select', true);
    ambience.setEnabled(settings.ambience && !settings.muted);
    music.setEnabled(settings.music && !settings.muted);
  };
  const soundAvailable = save.settings.sound || save.settings.ambience || save.settings.music;

  const streak = dailyStreak(save, today);
  const pinned = save.activeDaily && save.activeDaily.dateKey && !save.dailies[save.activeDaily.dateKey] ? save.activeDaily : null;
  const dailyStatus: DailyStatus = pinned
    ? { kind: 'active', round: pinned.roundIndex + 1, dateKey: pinned.dateKey!, today: pinned.dateKey === today }
    : save.dailies[today]
      ? { kind: 'done', depth: totals(save.dailies[today].results).depth }
      : { kind: 'new' };

  const recoveryPlan = useMemo(() => planRecovery(QUESTIONS, save.history, Date.now(), `recovery:${today}:${save.history.length}`), [save.history, today]);
  const recoveryBlocked = recoveryPlan ? null : 'Unlocks after you miss a question in a finished dive. Nothing to recover yet.';
  const recommendFor = (results: RoundResult[], timed: boolean) => {
    const r = recommend(results, timed, (id) => (hasQuestion(id) ? getQuestion(id) : undefined), !!recoveryPlan);
    return { ...r, onClick: () => openSetup(r.mode, r.preset) };
  };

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
        notice={notice}
        saveFailed={saveFailed}
        diverSlot={slotRef}
        recoveryBlocked={recoveryBlocked}
        onDaily={startDaily}
        onMode={(m) => openSetup(m)}
        onLog={() => setView({ kind: 'log' })}
        onGuide={() => setView({ kind: 'guide', back: { kind: 'landing' } })}
        guide={guideProgress(save.deepest)}
        onSetting={setSetting}
      />
    );
  } else if (view.kind === 'log') {
    const now = Date.now();
    const lookup = (id: string) => (hasQuestion(id) ? getQuestion(id) : undefined);
    screen = (
      <DiveLog
        sonar={skillSonar(save.history, lookup, now)}
        pacing={pacing(save.history, now)}
        totals={windowTotals(save.history, now)}
        dives={recentDives(save.history)}
        diverSlot={slotRef}
        onFocus={(skill) => openSetup('focus', { skill })}
        onUntimed={() => openSetup('explorer', { timed: false })}
        onExplore={() => openSetup('explorer')}
        onClear={() => persist(withHistoryCleared(saveRef.current, Date.now()))}
        onBack={goHome}
      />
    );
  } else if (view.kind === 'guide') {
    const back = view.back;
    const fromRun = back.kind === 'run' && run;
    screen = (
      <FieldGuide
        deepest={save.deepest}
        fresh={fromRun && sightings?.runId === run.id ? sightings.ids : []}
        diverSlot={slotRef}
        onExplore={() => openSetup('explorer')}
        onBack={() => setView(back)}
        backLabel={back.kind === 'landing' ? 'Back' : 'Back to results'}
      />
    );
  } else if (view.kind === 'setup') {
    screen = (
      <ModeSetup
        key={JSON.stringify(view.config)}
        initial={view.config}
        countFor={(c) => eligible(QUESTIONS, { skill: c.mode === 'focus' ? c.skill : null, difficulty: c.difficulty }).length}
        recovery={recoveryPlan}
        diverSlot={slotRef}
        onStart={startMode}
        onBack={goHome}
      />
    );
  } else if (view.kind === 'record') {
    screen = (
      <Results
        results={view.results}
        mode="daily"
        label={`Daily ${view.dateKey}`}
        streak={streak}
        diverSlot={slotRef}
        recommendation={recommendFor(view.results, true)}
        onHome={goHome}
      />
    );
  } else if (run && run.phase === 'results') {
    const isDaily = run.mode === 'daily';
    screen = (
      <Results
        results={run.results}
        mode={run.mode}
        label={isDaily ? `Daily ${run.dateKey}` : (practice?.label ?? MODE_INFO[run.mode as PracticeMode].name)}
        detail={isDaily ? null : practice?.detail}
        streak={streak}
        diverSlot={slotRef}
        recommendation={recommendFor(run.results, run.timed)}
        sightings={sightings?.runId === run.id ? FIELD_GUIDE.filter((e) => sightings.ids.includes(e.id)) : []}
        onGuide={() => setView({ kind: 'guide', back: { kind: 'run' } })}
        onAgain={!isDaily && practice ? () => (practice.config.mode === 'recovery' && !recoveryPlan ? goHome() : startMode(practice.config)) : undefined}
        onHome={goHome}
      />
    );
  } else if (run) {
    const q = getQuestion(run.questionIds[run.roundIndex]);
    const deferred = isDeferred(run);
    const total = run.questionIds.length;
    const earned = deferred ? 0 : totals(run.results).depth;
    const result = run.phase === 'feedback' ? run.results[run.roundIndex] : null;
    const frozenLeft =
      result && run.timed ? Math.max(0, q.timeLimitSec * 1000 - result.elapsedMs) : null;
    screen = (
      <div className="game">
        <header className="hud">
          <div className="hud-row">
            <RoundPips results={run.results} current={run.roundIndex} total={total} neutral={deferred} />
            {deferred ? (
              <div className="hud-mode">Sprint</div>
            ) : (
              <div className="hud-xp" aria-label={`${totals(run.results).xp} XP`}>
                <span className="xp-pearl" aria-hidden="true" />
                {totals(run.results).xp} XP
              </div>
            )}
            {soundAvailable && (
              <button type="button" className="btn btn-icon btn-mute" aria-pressed={muted} onClick={() => setSetting('muted', !muted)}>
                {muted ? 'Unmute' : 'Mute'}
              </button>
            )}
            <button type="button" className="btn btn-icon" onClick={() => exitDialog.current?.showModal()}>
              Exit
            </button>
          </div>
          <div className="hud-row">
            {deferred ? (
              <p className="sprint-status" aria-live="polite">
                {run.results.length === 0 ? 'Feedback at the end' : `${run.results.length} of ${total} locked in`}
              </p>
            ) : (
              <DepthReadout depth={earned} />
            )}
            <OxygenMeter timed={run.timed} deadline={run.deadline} limitMs={q.timeLimitSec * 1000} frozenLeftMs={frozenLeft} />
          </div>
        </header>
        {saveFailed && (
          <p className="save-banner" role="status">
            Progress isn’t being saved right now (browser storage is full or blocked). You can keep playing.
          </p>
        )}
        <main className="stage">
          <div className="left-col">
            <div className="diver-slot" ref={slotRef} aria-hidden="true" />
            <DepthGauge depth={earned} />
          </div>
          {run.phase === 'question' && (
            <QuestionPanel
              key={`${run.id}:${run.roundIndex}`}
              question={q}
              roundIndex={run.roundIndex}
              total={total}
              onSubmit={(a) => act('submit', a)}
              onSkip={() => act('skip')}
              onSelect={() => playSfx('select', sound)}
            />
          )}
          {run.phase === 'feedback' && result && (
            <FeedbackPanel question={q} result={result} roundIndex={run.roundIndex} total={total} onContinue={() => act('continue')} />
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
              : `This ${MODE_INFO[run.mode as PracticeMode].name} dive will be lost.`}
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
