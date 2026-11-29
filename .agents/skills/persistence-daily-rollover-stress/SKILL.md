---
name: persistence-daily-rollover-stress
description: Test browser storage, Daily date boundaries, migration and recovery.
---

# Persistence Daily Rollover Stress

## Execution contract
Read AGENTS.md, the product brief and relevant existing skills. Inspect the actual repo, scripts and running app before testing. Use the existing stack; prefer unit tests for pure rules, integration tests for persistence and browser tests for visible behavior. If Playwright or a browser is unavailable, record the limitation; do not substitute a claimed pass. Use isolated synthetic data, temporary browser profiles, injected clocks and deterministic seeds. Never alter real player history or stress a public deployment without permission. Reproduce first, capture evidence, fix the smallest cause, add a regression and rerun affected suites. Record expected/actual, seed, browser, commands, evidence and PASS/FAIL/BLOCKED/NOT RUN. Do not weaken assertions to get green tests.

## Failure injection
Use isolated storage adapter or browser contexts. Test malformed JSON, valid wrong schema, unknown version, missing keys, quota exceeded, denied storage, partial writes, duplicate records, stale question IDs, migration from prior version and interrupted final commit. Preserve valid history, show unsaved notice, fail safely without fabricating results. No destructive reset without consent.
- Refresh each phase (intro/question/feedback/results) including last round and expired deadline. Keep frozen IDs/version and same committed score. If content missing, explicit recovery/abandonment rather than regrade against changed bank.
- UTC 23:59:59.999 -> 00:00:00, local midnight not UTC, DST, timezone changes and a run crossing reset. Document policy for in-progress date (proposed: pin original UTC start date and credit only that date; new day's challenge independent). Check consecutive UTC streak, gap, duplicate completion, practice isolation.
- Two tabs start same Daily, finish concurrently, storage events, stale tab overwrite, clear history while active. At minimum detect/reconcile conflicts or explicitly restrict concurrent Daily runs; localStorage alone is not a transactional or anti-cheat system. Never claim cross-device sync or verified rankings.
## Gate
No silent loss or duplicate credit in supported paths; corruption recovery preserves unrelated settings and Daily lock where possible. Record unsupported concurrency or storage constraints as limitations and release risks.
