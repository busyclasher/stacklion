import { ROUNDS } from './constants';
import { deepestFromRecords, normaliseDepth, runDepth } from './fieldGuide';
import { MAX_HISTORY, mergeHistory, attemptsFor, type Attempt } from './history';
import type { Mode, Outcome, Run, RoundResult } from './types';

export const STORAGE_KEY = 'deepdive:v1';
const SAVE_VERSION = 1;
const MAX_DAILIES = 60;

export interface Settings {
  sound: boolean;
  /** Background music track (streamed, looped, muffled with depth). On by default; starts on the first tap. */
  music: boolean;
  /** True once the player has switched music on or off themselves. Until then music follows the default (on). */
  musicSet: boolean;
  /** Generated underwater ambience. */
  ambience: boolean;
  /** Quick mute from the dive screen. Silences effects and ambience without losing the choices. */
  muted: boolean;
  reduceMotion: boolean;
}

export interface DailyRecord {
  dateKey: string;
  bankVersion: number;
  questionIds: string[];
  results: RoundResult[];
  completedAt: number;
}

export interface SaveData {
  version: typeof SAVE_VERSION;
  settings: Settings;
  activeDaily: Run | null;
  dailies: Record<string, DailyRecord>;
  /** Graded rounds from completed runs in every mode (newest MAX_HISTORY). */
  history: Attempt[];
  /** When history was last cleared (ms, 0 = never). Records at or before it are dropped, even if another tab still has them. */
  historyClearedAt: number;
  /** Deepest earned depth (m) of any single completed dive, in any mode. Unlocks the Field Guide. Never lowered. */
  deepest: number;
}

export const DEFAULT_SETTINGS: Settings = { sound: false, music: true, musicSet: false, ambience: false, muted: false, reduceMotion: false };

export function emptySave(): SaveData {
  return { version: SAVE_VERSION, settings: { ...DEFAULT_SETTINGS }, activeDaily: null, dailies: {}, history: [], historyClearedAt: 0, deepest: 0 };
}

// ---------- validation guards ----------
const OUTCOMES: readonly Outcome[] = ['correct', 'incorrect', 'skipped', 'timeout'];
const MODES: readonly Mode[] = ['daily', 'explorer', 'focus', 'sprint', 'recovery'];
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isNumOrNull = (v: unknown) => v === null || isNum(v);
const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const isDateKey = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

function isResult(v: unknown): v is RoundResult {
  return (
    isObj(v) &&
    typeof v.questionId === 'string' &&
    OUTCOMES.includes(v.outcome as Outcome) &&
    (v.answer === null || typeof v.answer === 'string') &&
    isNum(v.elapsedMs)
  );
}

function isResults(v: unknown, ids: string[]): v is RoundResult[] {
  return Array.isArray(v) && v.length <= ids.length && v.every((r, i) => isResult(r) && r.questionId === ids[i]);
}

export function isRun(v: unknown): v is Run {
  if (!isObj(v)) return false;
  if (typeof v.id !== 'string' || !MODES.includes(v.mode as Mode)) return false;
  if (!(v.dateKey === null || isDateKey(v.dateKey)) || !isNum(v.bankVersion)) return false;
  if (!isStrArr(v.questionIds)) return false;
  const len = v.questionIds.length;
  if ((v.mode === 'daily' ? len !== ROUNDS : len < 1 || len > ROUNDS) || new Set(v.questionIds).size !== len) return false;
  if (typeof v.timed !== 'boolean') return false;
  if (!['question', 'feedback', 'descending', 'results'].includes(v.phase as string)) return false;
  if (!isNum(v.roundIndex) || v.roundIndex < 0 || v.roundIndex >= len || !Number.isInteger(v.roundIndex)) return false;
  if (!isNumOrNull(v.roundStartedAt) || !isNumOrNull(v.deadline) || !isNumOrNull(v.completedAt)) return false;
  if (!isResults(v.results, v.questionIds)) return false;
  // Phase and result count must agree.
  const n = v.results.length;
  const ri = v.roundIndex;
  if ((v.phase === 'question' || v.phase === 'descending') && n !== ri) return false;
  if (v.phase === 'feedback' && n !== ri + 1) return false;
  if (v.phase === 'results' && n !== len) return false;
  if (v.timed && v.phase === 'question' && v.deadline === null) return false;
  return true;
}

function isAttempt(v: unknown): v is Attempt {
  return (
    isObj(v) &&
    typeof v.k === 'string' &&
    typeof v.q === 'string' &&
    OUTCOMES.includes(v.o as Outcome) &&
    isNum(v.at) &&
    (v.m === undefined || MODES.includes(v.m as Mode)) &&
    (v.t === undefined || typeof v.t === 'boolean') &&
    (v.ms === undefined || isNum(v.ms))
  );
}

function isDailyRecord(v: unknown, key: string): v is DailyRecord {
  return (
    isObj(v) &&
    v.dateKey === key &&
    isNum(v.bankVersion) &&
    isStrArr(v.questionIds) &&
    v.questionIds.length === ROUNDS &&
    isResults(v.results, v.questionIds) &&
    v.results.length === ROUNDS &&
    isNum(v.completedAt)
  );
}

/** Parse a raw stored string. Anything malformed falls back to defaults, field by field. */
export function parseSave(raw: string | null): SaveData {
  const save = emptySave();
  if (!raw) return save;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return save;
  }
  if (!isObj(data) || data.version !== SAVE_VERSION) return save;

  if (isObj(data.settings)) {
    for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
      if (typeof data.settings[k] === 'boolean') save.settings[k] = data.settings[k] as boolean;
    }
    // Saves from before music defaulted to on stored music:false without the player choosing it.
    if (!save.settings.musicSet) save.settings.music = DEFAULT_SETTINGS.music;
  }
  if (isRun(data.activeDaily) && data.activeDaily.mode === 'daily' && data.activeDaily.dateKey) {
    save.activeDaily = data.activeDaily;
  }
  if (isObj(data.dailies)) {
    for (const [k, rec] of Object.entries(data.dailies)) {
      if (isDailyRecord(rec, k)) save.dailies[k] = rec;
    }
  }
  if (isNum(data.historyClearedAt) && data.historyClearedAt >= 0) save.historyClearedAt = data.historyClearedAt;
  if (Array.isArray(data.history)) {
    const valid = data.history.filter(isAttempt);
    save.history = mergeHistory(valid.slice(Math.max(0, valid.length - MAX_HISTORY)), []).filter((a) => a.at > save.historyClearedAt);
  }
  // Saves from before the Field Guide have no `deepest`: recover it from what they do have.
  save.deepest = Math.max(normaliseDepth(data.deepest), deepestFromRecords(Object.values(save.dailies), save.history));
  return save;
}

/** Log a completed run's rounds to history (any mode). Idempotent. */
export function withRunHistory(save: SaveData, run: Run): SaveData {
  const add = attemptsFor(run);
  if (!add.length || save.history.some((a) => a.k === add[0].k)) return save;
  return { ...save, history: mergeHistory(save.history, add) };
}

/** Raise the deepest-dive record for a completed run (any mode). Idempotent; never lowers it. */
export function withDeepest(save: SaveData, run: Run): SaveData {
  if (run.phase !== 'results') return save;
  const d = runDepth(run.results);
  return d > save.deepest ? { ...save, deepest: d } : save;
}

/** Forget practice history (Recovery, reviews and the Dive Log). Daily results, streaks and Field Guide sightings are kept. */
export function withHistoryCleared(save: SaveData, now: number): SaveData {
  return { ...save, history: [], historyClearedAt: Math.max(now, save.historyClearedAt) };
}

/** Store a completed daily. Saving the same run twice changes nothing. */
export function withCompletedDaily(save: SaveData, run: Run): SaveData {
  if (run.mode !== 'daily' || !run.dateKey || run.phase !== 'results' || run.completedAt === null) return save;
  if (save.dailies[run.dateKey]) {
    return save.activeDaily?.id === run.id ? { ...save, activeDaily: null } : save;
  }
  const dailies: Record<string, DailyRecord> = {
    ...save.dailies,
    [run.dateKey]: {
      dateKey: run.dateKey,
      bankVersion: run.bankVersion,
      questionIds: run.questionIds,
      results: run.results,
      completedAt: run.completedAt,
    },
  };
  const keys = Object.keys(dailies).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_DAILIES))) delete dailies[k];
  return { ...save, dailies, activeDaily: null };
}

/** Number of consecutive UTC days ending today (or yesterday) with a completed daily. */
export function dailyStreak(save: SaveData, todayKey: string): number {
  const day = 86_400_000;
  let t = Date.parse(`${todayKey}T00:00:00Z`);
  if (!save.dailies[todayKey]) t -= day;
  let streak = 0;
  while (save.dailies[new Date(t).toISOString().slice(0, 10)]) {
    streak++;
    t -= day;
  }
  return streak;
}

// ---------- browser adapter (never throws) ----------
function safeStorage(): Storage | null {
  try {
    const s = globalThis.localStorage;
    if (!s) return null;
    const probe = '__deepdive_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

export function loadSave(): { save: SaveData; available: boolean } {
  const s = safeStorage();
  if (!s) return { save: emptySave(), available: false };
  try {
    return { save: parseSave(s.getItem(STORAGE_KEY)), available: true };
  } catch {
    return { save: emptySave(), available: false };
  }
}

/**
 * Combine what this tab wants to write with what is already stored, since another tab may
 * have written in the meantime. Completed dailies are immutable: a stored record always wins
 * and is never dropped. An active daily whose date is already completed is discarded.
 */
export function mergeForWrite(stored: SaveData, next: SaveData): SaveData {
  const dailies: Record<string, DailyRecord> = { ...next.dailies, ...stored.dailies };
  const keys = Object.keys(dailies).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_DAILIES))) delete dailies[k];
  const a = next.activeDaily;
  const activeDaily = a && a.dateKey && dailies[a.dateKey] ? null : a;
  const historyClearedAt = Math.max(stored.historyClearedAt, next.historyClearedAt);
  const history = mergeHistory(stored.history, next.history).filter((a) => a.at > historyClearedAt);
  const deepest = Math.max(stored.deepest, next.deepest);
  return { ...next, dailies, activeDaily, history, historyClearedAt, deepest };
}

export type DailyConflict = 'completed-elsewhere' | 'replaced-elsewhere' | 'advanced-elsewhere' | null;

/**
 * Has another tab moved this daily run on? Call this before applying a transition to an
 * unfinished daily run. localStorage is not transactional, so this detects conflicts
 * after the fact. It does not lock anything.
 */
export function detectDailyConflict(stored: SaveData, run: Run): DailyConflict {
  if (run.mode !== 'daily' || !run.dateKey || run.phase === 'results') return null;
  if (stored.dailies[run.dateKey]) return 'completed-elsewhere';
  const a = stored.activeDaily;
  if (a && a.id !== run.id) return 'replaced-elsewhere';
  if (a && a.results.length > run.results.length) return 'advanced-elsewhere';
  return null;
}

/** Re-read storage, merge and write. ok=false means the write failed (quota, denied). */
export function writeSave(save: SaveData): { ok: boolean; merged: SaveData } {
  const s = safeStorage();
  if (!s) return { ok: false, merged: save };
  try {
    const merged = mergeForWrite(parseSave(s.getItem(STORAGE_KEY)), save);
    s.setItem(STORAGE_KEY, JSON.stringify(merged));
    return { ok: true, merged };
  } catch {
    return { ok: false, merged: save };
  }
}
