---
name: stress-test-orchestrator
description: Coordinate adversarial regression campaigns and demo release gates.
---

# Stress Test Orchestrator

## Execution contract
Read AGENTS.md, the product brief and relevant existing skills. Inspect the actual repo, scripts and running app before testing. Use the existing stack; prefer unit tests for pure rules, integration tests for persistence and browser tests for visible behavior. If Playwright or a browser is unavailable, record the limitation; do not substitute a claimed pass. Use isolated synthetic data, temporary browser profiles, injected clocks and deterministic seeds. Never alter real player history or stress a public deployment without permission. Reproduce first, capture evidence, fix the smallest cause, add a regression and rerun affected suites. Record expected/actual, seed, browser, commands, evidence and PASS/FAIL/BLOCKED/NOT RUN. Do not weaken assertions to get green tests.

## Campaign
1. Discover actual routes, modes, question schemas, persistence keys, test commands and enabled features. Map each invariant to at least one test. Record commit and environment; run baseline build, lint, types and tests if available.
2. Prioritize P0 (unplayable, wrong grading, duplicate credit, lost Daily result, leaked Sprint answers, inaccessible primary flow), P1 (major mode, audio or analytics defect), P2 (cosmetic or optional enhancement). Record existing failures separately from regressions.
3. Run the specialized skills below in isolation, then cross-feature end-to-end scenarios. Start with deterministic fixtures, then seeded randomized sequences; preserve failing seeds and minimize failing traces.
4. Run a final clean-profile production-build rehearsal, repeat a returning-user run and a degraded-network run. Test actual enabled features only; mark missing planned features NOT RUN, not passed. Do not add dependencies or redesign the product merely for a test.
## Proposed release gates
- Zero unresolved P0 or P1 affecting the demo path; all enabled mode smoke tests and critical invariants pass; no uncaught exceptions on primary routes. Any exception requires an explicit documented go/no-go decision.
- Target at least 100 seeded state sequences and three browser runs of each enabled mode; report actual counts, not targets. Browser/device coverage and performance targets are provisional.
- Produce docs/qa/stress-report.md, a machine-readable results file if feasible, regression tests, screenshots/traces for failures, and a concise release decision. Never treat no observed failures as proof of absence.
