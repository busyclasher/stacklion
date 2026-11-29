---
name: mode-difficulty-selection-stress
description: Validate every practice mode, filter, selection and deferred feedback rule.
---

# Mode Difficulty Selection Stress

## Execution contract
Read AGENTS.md, the product brief and relevant existing skills. Inspect the actual repo, scripts and running app before testing. Use the existing stack; prefer unit tests for pure rules, integration tests for persistence and browser tests for visible behavior. If Playwright or a browser is unavailable, record the limitation; do not substitute a claimed pass. Use isolated synthetic data, temporary browser profiles, injected clocks and deterministic seeds. Never alter real player history or stress a public deployment without permission. Reproduce first, capture evidence, fix the smallest cause, add a regression and rerun affected suites. Record expected/actual, seed, browser, commands, evidence and PASS/FAIL/BLOCKED/NOT RUN. Do not weaken assertions to get green tests.

## Matrix
Daily, Explorer, Focus, Interview Sprint, Recovery × easy/medium/hard/mixed × timed/untimed where supported × four primary skills where applicable. Unsupported combinations must not be offered. Generate pairwise coverage plus exhaustive selection unit tests across filters. Use banks of 0, 1, 6, 7, 8 and many eligible items, duplicate IDs, shuffled order, missing tags and stale versions.
## Assertions
- Same UTC seed and bank version select same Daily IDs regardless of ordering/timezone. Existing published fixtures unchanged. All normal runs contain seven unique IDs; no unrelated fillers. Explicit shorter drill only if supported, with proportional max and separate label.
- Explorer/Recovery default untimed; Focus follows selected option; Sprint timed. Freeze config and versions at start; changes require explicit exit or new run. Verify immediate feedback modes and deferred Sprint separately.
- Sprint must not reveal correctness through HUD depth/XP, colors, accessible announcements, audio, animation, answer reviews, analytics or recommendations before results. Inspect visible UI and emitted events; client data is not secure competitive grading.
- Practice never modifies Daily lock, streak or score. All offered modes complete, restart, exit and recover; empty filters have honest availability and usable return path.
## Evidence
Record coverage counts by mode/skill/difficulty, seed, selected IDs and unsupported cases; include a screenshot of empty inventory and deferred feedback. Hide unfinished modes rather than leave dead controls.
