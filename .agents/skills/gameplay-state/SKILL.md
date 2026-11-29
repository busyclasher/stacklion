---
name: gameplay-state
description: >-
  Implement or debug the seven-round game loop, timer, answer submission, scoring, depth, persistence, and daily runs. Use when editing game logic or state transitions.
---

# Gameplay State

## Contract
The product brief is authoritative. The default seven rounds award 100 XP and 1,000m per correct answer. Wrong, skipped and timed-out rounds award zero. Difficulty follows question index; art follows earned depth. No lives, speed bonuses or early elimination unless the brief changes.

## Implementation sequence
1. Inspect existing types and state. Keep grading, scoring, date selection and reducer transitions as pure functions where practical.
2. Use explicit phases: landing, briefing (optional), question, feedback, results. The only legal grading transition is question -> feedback.
3. Model the outcome as `correct | incorrect | skipped | timeout`. Save original answer, question ID and elapsed time once. Derive totals from results rather than maintaining independent counters.
4. Use a deadline as the timer source of truth. Timer callbacks carry run ID and round ID; ignore stale events. At or after the deadline, resolve timeout even if a submit event arrives first. An untimed round has a null deadline.
5. Keep visual depth separate from authoritative depth. During Continue, transition to the earned depth, then start the next timer when the next prompt is interactive. Incorrect answers do not move the avatar downward.
6. Use versioned local storage with parse/validation guards. Freeze the selected question IDs, question bank version and deadline for an active daily run. A refresh must not grant more time. UTC dates determine daily IDs; practice is replayable. Do not claim server-level anti-cheat.

## Invariants
- At most one recorded outcome per round; result length <= 7.
- Score = 100 * correct count; depth = 1,000 * correct count.
- Feedback never consumes the next round's timer.
- No state updates from previous rounds can grade the active question.
- A completed run has exactly seven unique round outcomes and persists idempotently.
- Unavailable or corrupt browser storage must not prevent gameplay.

## Tests before completion
Use the project's existing test runner. Inject a clock or use fake timers, not real sleeps. Cover double-click, Enter + click, submit exactly at deadline, stale timeout, skip, all-correct, all-wrong, mixed outcomes, refresh recovery, hidden tab, final Continue and replay. Verify local daily reset across UTC midnight and deterministic selection from stable IDs. Test 0, 3, 6 and 7 correct answers against rank/depth thresholds in the brief.

## Anti-patterns
Do not use component animation callbacks as the only authority for game progress, decrementing intervals as the clock, or storage as a trusted leaderboard. Do not introduce backend services for prototype-only state. Report tests actually run and unresolved edge cases.
