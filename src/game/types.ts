export type Difficulty = 'easy' | 'medium' | 'hard';

export type Topic =
  | 'complexity'
  | 'data-structures'
  | 'patterns'
  | 'code-trace'
  | 'bug-hunt'
  | 'edge-cases';

export type CodeLang = 'javascript' | 'python';

interface QuestionBase {
  id: string;
  topic: Topic;
  difficulty: Difficulty;
  /** Oxygen supply in seconds. */
  timeLimitSec: number;
  prompt: string;
  code?: { lang: CodeLang; source: string };
  explanation: string;
  takeaway: string;
}

export interface ChoiceQuestion extends QuestionBase {
  format: 'choice';
  choices: string[];
  answerIndex: number;
}

export interface TypedQuestion extends QuestionBase {
  format: 'typed';
  /** How the typed answer is normalised before it is compared with the aliases. */
  normalize: 'complexity' | 'integer' | 'token' | 'list';
  /** Canonical answer shown to the player. */
  canonical: string;
  /** Every accepted spelling, compared after normalisation. */
  accept: string[];
  placeholder?: string;
}

export type Question = ChoiceQuestion | TypedQuestion;

export type Outcome = 'correct' | 'incorrect' | 'skipped' | 'timeout';

export interface RoundResult {
  questionId: string;
  outcome: Outcome;
  /** The original answer as given (choice index as a string, or typed text). Null if skipped or timed out. */
  answer: string | null;
  elapsedMs: number;
}

/** Daily is the shared challenge. The others are practice modes and never touch Daily state. */
export type Mode = 'daily' | 'explorer' | 'focus' | 'sprint' | 'recovery';
export type PracticeMode = Exclude<Mode, 'daily'>;

export type RunPhase = 'question' | 'feedback' | 'descending' | 'results';

export interface Run {
  id: string;
  mode: Mode;
  /** UTC date key, daily runs only. */
  dateKey: string | null;
  bankVersion: number;
  /** 7 for a normal dive. A Focus drill on a small filter may be shorter (1–7). */
  questionIds: string[];
  timed: boolean;
  phase: RunPhase;
  roundIndex: number;
  /** Null while descending (the prompt is not interactive yet). */
  roundStartedAt: number | null;
  /** Null for untimed rounds or before the round starts. */
  deadline: number | null;
  results: RoundResult[];
  completedAt: number | null;
}
