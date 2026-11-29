---
name: learning-analytics-integrity-stress
description: Verify expedition reports, skill sonar and history against independent fixtures.
---

# Learning Analytics Integrity Stress

## Execution contract
Read AGENTS.md, the product brief and relevant existing skills. Inspect the actual repo, scripts and running app before testing. Use the existing stack; prefer unit tests for pure rules, integration tests for persistence and browser tests for visible behavior. If Playwright or a browser is unavailable, record the limitation; do not substitute a claimed pass. Use isolated synthetic data, temporary browser profiles, injected clocks and deterministic seeds. Never alter real player history or stress a public deployment without permission. Reproduce first, capture evidence, fix the smallest cause, add a regression and rerun affected suites. Record expected/actual, seed, browser, commands, evidence and PASS/FAIL/BLOCKED/NOT RUN. Do not weaken assertions to get green tests.

## Oracle fixtures
- 4 correct, 1 incorrect, 1 skipped, 1 timeout => 400 XP, 4,000m, 4/7 correct, answered accuracy 4/5 =80%, skip=1, timeout=1. No answered attempts => no accuracy, never 0% or NaN. All correct/wrong and unknown metadata cases.
- Primary skill only contributes once to headline counts; secondary tags never inflate totals. One attempt per run+round, completed runs only for mastery, immutable metadata snapshot. Review UI, totals and charts must reconcile with raw fixture.
- 30-day trailing window with injected clock, latest answered per distinct family, repeated item variants, old incorrect/new correct and reverse; stable tie-break for same timestamp. Test missing family fallback, bank updates and mixed difficulty/mode comparability.
- Status: 0 families unexplored; 1–4 early signal; >=5 distinct families: <60% needs practice, 60–<80% developing, >=80% strong signal. Test 4/5 families and exact ratios around thresholds (including rounded display). Never claim interview readiness from these labels.
- Pacing signal separate: >=5 timed presentations and >=2 timeouts per proposed rule; timeout/skip do not become knowledge failures. Median time only comparable answered timed items. Sprint results hidden until complete.
## Presentation and privacy
Check empty/history-heavy charts, long labels, screen reader text alternatives, no fake mastery, clear-history confirmation, deletion refresh, no raw answers in share cards. Compare summary against independent pure reference function, not same production implementation. Verify no actual user data in fixtures or report.
