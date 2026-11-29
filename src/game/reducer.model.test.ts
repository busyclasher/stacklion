/**
 * Model-based stress test (game-state-race-stress skill).
 * Seeded random sequences of adversarial actions are applied to the production reducer
 * and to an independent reference model written from the rules. After each step, state and
 * invariants must agree. A failing seed is reported with a minimised trace.
 */
import { describe, expect, it } from 'vitest';
import { getQuestion, QUESTIONS } from '../content/questions';
import { rng, selectQuestions } from './daily';
import { createRun, recoverRun, reduceRun, type RunAction } from './reducer';
import { parseSave, emptySave } from './storage';
import type { Outcome, Run } from './types';

const SEEDS = 200;
const STEPS = 90;
const T0 = 1_700_000_000_000;

// ── independent reference model ──
interface Model {
  runId: string;
  timed: boolean;
  limits: number[]; // ms per round
  answers: string[]; // correct answer per round
  phase: 'question' | 'feedback' | 'descending' | 'results';
  round: number;
  outcomes: Outcome[];
  deadline: number | null;
}
function modelStep(m: Model, a: Step): Model {
  if (a.runId !== m.runId || a.round !== m.round) return m;
  const expired = m.deadline !== null && a.now >= m.deadline;
  const grade = (o: Outcome): Model => ({ ...m, phase: 'feedback', outcomes: [...m.outcomes, o] });
  switch (a.kind) {
    case 'submitRight':
    case 'submitWrong':
    case 'skip':
      if (m.phase !== 'question') return m;
      if (expired) return grade('timeout');
      if (a.kind === 'skip') return grade('skipped');
      return grade(a.kind === 'submitRight' ? 'correct' : 'incorrect');
    case 'timeout':
      return m.phase === 'question' && expired ? grade('timeout') : m;
    case 'continue':
      if (m.phase !== 'feedback') return m;
      if (m.round === 6) return { ...m, phase: 'results', deadline: null };
      if (m.outcomes[m.round] === 'correct') return { ...m, phase: 'descending', round: m.round + 1, deadline: null };
      return { ...m, phase: 'question', round: m.round + 1, deadline: m.timed ? a.now + m.limits[m.round + 1] : null };
    case 'beginRound':
      if (m.phase !== 'descending') return m;
      return { ...m, phase: 'question', deadline: m.timed ? a.now + m.limits[m.round] : null };
    case 'hydrate':
      if (m.phase === 'question' && expired) return grade('timeout');
      if (m.phase === 'descending') return { ...m, phase: 'question', deadline: m.timed ? a.now + m.limits[m.round] : null };
      return m;
  }
}

type Kind = 'submitRight' | 'submitWrong' | 'skip' | 'timeout' | 'continue' | 'beginRound' | 'hydrate';
interface Step {
  kind: Kind;
  runId: string;
  round: number;
  now: number;
}

function toAction(s: Step, answers: string[], wrong: string[]): RunAction | null {
  const base = { runId: s.runId, roundIndex: s.round, now: s.now };
  switch (s.kind) {
    case 'submitRight':
      return { type: 'submit', answer: answers[s.round] ?? '0', ...base };
    case 'submitWrong':
      return { type: 'submit', answer: wrong[s.round] ?? 'x', ...base };
    case 'skip':
    case 'timeout':
    case 'continue':
    case 'beginRound':
      return { type: s.kind, ...base };
    case 'hydrate':
      return null;
  }
}

function setup(seed: number) {
  const timed = seed % 3 !== 0;
  const ids = selectQuestions(QUESTIONS, `model-${seed}`);
  const qs = ids.map(getQuestion);
  const answers = qs.map((q) => (q.format === 'choice' ? String(q.answerIndex) : q.canonical));
  const wrong = qs.map((q) => (q.format === 'choice' ? String((q.answerIndex + 1) % q.choices.length) : 'zzz'));
  const run = createRun({ id: `run-${seed}`, mode: 'daily', dateKey: '2026-11-29', bankVersion: 1, questionIds: ids, timed, now: T0 }, getQuestion);
  const model: Model = {
    runId: run.id,
    timed,
    limits: qs.map((q) => q.timeLimitSec * 1000),
    answers,
    phase: 'question',
    round: 0,
    outcomes: [],
    deadline: timed ? T0 + qs[0].timeLimitSec * 1000 : null,
  };
  return { run, model, answers, wrong };
}

function genSteps(seed: number, run: Run): Step[] {
  const r = rng(seed * 7919 + 13);
  const kinds: Kind[] = ['submitRight', 'submitWrong', 'skip', 'timeout', 'continue', 'continue', 'beginRound', 'hydrate'];
  const steps: Step[] = [];
  let now = T0;
  // Sequences are generated against a shadow model so time jumps can target real deadlines.
  let shadow = setup(seed).model;
  for (let i = 0; i < STEPS; i++) {
    const roll = r();
    if (roll < 0.1 && shadow.deadline !== null) now = shadow.deadline + [-1, 0, 1][Math.floor(r() * 3)];
    else if (roll < 0.25) now += Math.floor(r() * 100_000);
    else now += Math.floor(r() * 4000);
    const kind = kinds[Math.floor(r() * kinds.length)];
    let runId = run.id;
    let round = shadow.round;
    const stale = r();
    if (stale < 0.08) round = Math.max(0, round - 1 - Math.floor(r() * 2)); // stale previous round
    else if (stale < 0.12) round = round + 1; // future round
    else if (stale < 0.15) runId = 'other-run';
    if (kind === 'hydrate') {
      runId = run.id;
      round = shadow.round;
    }
    const s = { kind, runId, round, now };
    steps.push(s);
    shadow = modelStep(shadow, s);
  }
  return steps;
}

function hydrate(run: Run, now: number): Run {
  // Round-trip through storage exactly as a page refresh would.
  const raw = JSON.stringify({ ...emptySave(), activeDaily: run });
  const parsed = parseSave(raw).activeDaily;
  if (!parsed) throw new Error('valid run rejected by parseSave');
  return recoverRun(parsed, now, getQuestion);
}

function check(seed: number, steps: Step[]): string | null {
  let { run, model, answers, wrong } = setup(seed);
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    const prevResults = run.results.length;
    if (s.kind === 'hydrate') {
      if (run.phase !== 'results') run = hydrate(run, s.now);
    } else {
      const a = toAction(s, answers, wrong)!;
      run = reduceRun(run, a, getQuestion);
    }
    model = modelStep(model, s);
    const got = { phase: run.phase, round: run.roundIndex, outcomes: run.results.map((x) => x.outcome), deadline: run.deadline };
    const want = { phase: model.phase, round: model.round, outcomes: model.outcomes, deadline: model.deadline };
    if (JSON.stringify(got) !== JSON.stringify(want)) return `step ${i} ${JSON.stringify(s)}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
    // Invariants
    if (run.results.length > 7) return `step ${i}: more than 7 results`;
    if (run.results.length - prevResults > 1) return `step ${i}: two results committed by one action`;
    if (new Set(run.results.map((x) => x.questionId)).size !== run.results.length) return `step ${i}: duplicate question result`;
    if (run.results.some((x, k) => x.questionId !== run.questionIds[k])) return `step ${i}: result attached to wrong round`;
    if (run.phase === 'results' && run.results.length !== 7) return `step ${i}: results with ${run.results.length} rounds`;
    if (run.results.some((x) => x.outcome !== 'correct' && x.outcome !== 'incorrect' && x.answer !== null)) return `step ${i}: answer stored for skip/timeout`;
  }
  return null;
}

/** Shrink a failing trace by deleting steps while it still fails. */
function minimise(seed: number, steps: Step[]): Step[] {
  let cur = steps;
  for (let i = cur.length - 1; i >= 0; i--) {
    const trial = cur.filter((_, k) => k !== i);
    if (check(seed, trial)) cur = trial;
  }
  return cur;
}

describe('reducer vs reference model (seeded)', () => {
  it(`${SEEDS} seeds × ${STEPS} adversarial steps agree with the model and keep invariants`, () => {
    const failures: string[] = [];
    let completed = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const { run } = setup(seed);
      const steps = genSteps(seed, run);
      const err = check(seed, steps);
      if (err) {
        const min = minimise(seed, steps);
        failures.push(`seed ${seed}: ${err}\n  minimal trace: ${JSON.stringify(min)}`);
      } else {
        // Count how many sequences actually reached results, so coverage is reported honestly.
        let r = run;
        const { answers, wrong } = setup(seed);
        for (const s of steps) r = s.kind === 'hydrate' ? (r.phase === 'results' ? r : hydrate(r, s.now)) : reduceRun(r, toAction(s, answers, wrong)!, getQuestion);
        if (r.phase === 'results') completed++;
      }
    }
    console.log(`[model] seeds=${SEEDS} steps/seed=${STEPS} reachedResults=${completed} failures=${failures.length}`);
    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('scores derived from committed outcomes stay within 0–700 XP / 0–7,000 m on every completed seed', async () => {
    const { totals } = await import('./constants');
    for (let seed = 1; seed <= SEEDS; seed++) {
      const { run, answers, wrong } = setup(seed);
      let r = run;
      for (const s of genSteps(seed, run)) r = s.kind === 'hydrate' ? (r.phase === 'results' ? r : hydrate(r, s.now)) : reduceRun(r, toAction(s, answers, wrong)!, getQuestion);
      const t = totals(r.results);
      expect(t.xp).toBe(100 * r.results.filter((x) => x.outcome === 'correct').length);
      expect(t.depth).toBe(t.xp * 10);
      expect(t.xp).toBeLessThanOrEqual(700);
    }
  });
});
