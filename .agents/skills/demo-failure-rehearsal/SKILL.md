---
name: demo-failure-rehearsal
description: Rehearse the complete production demo and recovery from realistic failures.
---

# Demo Failure Rehearsal

## Execution contract
Read AGENTS.md, the product brief and relevant existing skills. Inspect the actual repo, scripts and running app before testing. Use the existing stack; prefer unit tests for pure rules, integration tests for persistence and browser tests for visible behavior. If Playwright or a browser is unavailable, record the limitation; do not substitute a claimed pass. Use isolated synthetic data, temporary browser profiles, injected clocks and deterministic seeds. Never alter real player history or stress a public deployment without permission. Reproduce first, capture evidence, fix the smallest cause, add a regression and rerun affected suites. Record expected/actual, seed, browser, commands, evidence and PASS/FAIL/BLOCKED/NOT RUN. Do not weaken assertions to get green tests.

## Script
Run production build from clean profile: landing -> Daily -> correct/wrong/timeout/skip -> results -> review -> recommended Recovery or Focus -> return home. Repeat with returning profile and Daily lock. Verify every visible CTA and audio settings. Complete Sprint if enabled and confirm deferred reveal. Use synthetic data labeled DEMO, never mix with real history.
## Fault drills
Slow/failed assets, offline after load (only claim offline support if verified), storage denial, autoplay blocked, tab refresh mid-question, mobile viewport, clipboard failure, unexpected navigation. Verify user-visible fallback and ability to continue or restart honestly. Test deployed preview only if authorized; no load attacks.
## Freeze checklist
Record commit/build command, exact demo URL or local command, fixture reset method, known limitations, browser/device tested, fallback local production build and optionally recorded walkthrough (clearly labeled). No last-minute feature additions. Rerun critical tests after any fix. Go only if core flow, score integrity, grading, debrief, enabled modes and critical accessibility checks pass; unresolved blocking failures -> NO GO, reduce scope explicitly or repair. Deliver presenter script and a 5-minute moderated playtest plan; do not fabricate user feedback.
