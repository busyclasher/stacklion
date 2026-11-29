## File: `README_STRESS.md`

# Deep Dive stress-testing pack v3
Additive to the base and expansion skills. This pack is a testing specification, not executed tests. Extract into project root; merge AGENTS_STRESS.md into existing AGENTS.md rather than overwrite. Read the product brief and expansion specs first. Existing Daily invariants take precedence; proposed policies/budgets must be confirmed against implementation.

## Run order
1. Orchestrator baseline.
2. Game state, persistence, modes and grading (P0).
3. Analytics and recovery (P0 if visible).
4. Audio, animation, accessibility and device chaos.
5. Production demo rehearsal and go/no-go.

## Kickoff prompt
Read AGENTS.md, DEEP_DIVE_PROTOTYPE.md, the expansion skills and AGENTS_STRESS.md. Execute the stress-test-orchestrator skill against the current implementation. Reproduce failures before fixing them; add deterministic regressions, run actual commands, capture evidence and report blocked checks. Preserve Daily rules and avoid feature creep. Execute all relevant specialized stress skills, then run the production demo rehearsal. Do not invent test results or user feedback. Return a prioritized bug list, test coverage, changed files, remaining limitations and go/no-go decision.


---

## File: `AGENTS_STRESS.md`

# AGENTS.md stress-testing addendum (merge, do not overwrite)

Load the orchestrator for any full QA campaign. Load the relevant skill for changes to its domain. Keep existing product rules intact; record deviations.

- `.agents/skills/stress-test-orchestrator/SKILL.md`: Coordinate adversarial regression campaigns and demo release gates.
- `.agents/skills/game-state-race-stress/SKILL.md`: Break timer, scoring and reducer transitions with adversarial input sequences.
- `.agents/skills/mode-difficulty-selection-stress/SKILL.md`: Validate every practice mode, filter, selection and deferred feedback rule.
- `.agents/skills/question-grading-stress/SKILL.md`: Adversarially audit technical correctness and answer evaluation across all four skills.
- `.agents/skills/audio-lifecycle-stress/SKILL.md`: Test underwater ambience, music and sound effects across lifecycle and permission failures.
- `.agents/skills/ocean-animation-performance-stress/SKILL.md`: Stress pixel-art rendering, transitions, resource use and degraded assets.
- `.agents/skills/learning-analytics-integrity-stress/SKILL.md`: Verify expedition reports, skill sonar and history against independent fixtures.
- `.agents/skills/adaptive-recovery-stress/SKILL.md`: Challenge recommendations, review schedules and mastery progression.
- `.agents/skills/persistence-daily-rollover-stress/SKILL.md`: Test browser storage, Daily date boundaries, migration and recovery.
- `.agents/skills/accessibility-device-chaos-stress/SKILL.md`: Verify keyboard, touch, assistive technology and layout under interruptions.
- `.agents/skills/demo-failure-rehearsal/SKILL.md`: Rehearse the complete production demo and recovery from realistic failures.

Require evidence, isolated fixtures, regression tests and honest status. No public load testing or real player data mutation.


---

## File: `.agents/skills/stress-test-orchestrator/SKILL.md`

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


---

## File: `.agents/skills/game-state-race-stress/SKILL.md`

---
name: game-state-race-stress
description: Break timer, scoring and reducer transitions with adversarial input sequences.
---

# Game State Race Stress

## Execution contract
Read AGENTS.md, the product brief and relevant existing skills. Inspect the actual repo, scripts and running app before testing. Use the existing stack; prefer unit tests for pure rules, integration tests for persistence and browser tests for visible behavior. If Playwright or a browser is unavailable, record the limitation; do not substitute a claimed pass. Use isolated synthetic data, temporary browser profiles, injected clocks and deterministic seeds. Never alter real player history or stress a public deployment without permission. Reproduce first, capture evidence, fix the smallest cause, add a regression and rerun affected suites. Record expected/actual, seed, browser, commands, evidence and PASS/FAIL/BLOCKED/NOT RUN. Do not weaken assertions to get green tests.

## Invariants
Daily: 7 unique questions, 2 easy/3 medium/2 hard, 30/45/60s, 100 XP and 1,000m per correct, no speed bonus. Wrong/skip/timeout award zero; all seven rounds can finish. Score and earned depth derive from committed results, never animations. At most one result per run+round. Deadline is authoritative; propose expiry at now >= deadline (document boundary and reconcile existing implementation). Untimed deadline is null.
## Attacks
- Submit at deadline minus 1ms, exactly deadline, plus 1ms; race submit/skip/timeout in every order; repeat clicks, Enter key repeat, touch+click, double continue. Assert only one commit, no duplicate XP, no index jump.
- Deliver delayed callbacks from prior run/round; unmount/remount, navigate back, switch modes during feedback, rapid replay. Feedback cannot tick; next timer starts only when interactive.
- Hide tab longer than deadline, suspend and resume, refresh before/after expiry; simulate clock moving backwards/forwards and report wall-clock limitations. No free restart; clamp display and reconcile persisted deadline.
- Run 0/7 and 7/7, alternating outcomes, all skipped/all timeout, final-round refresh, reduced-motion transition. Assert 0–700 XP and 0–7,000m, exact result count and no premature completion.
## Automation
Use fake clock and seeded model-based action sequences (submit, skip, timeout, continue, hydrate, exit, stale event). Compare reducer with a simple reference model after each action; preserve seed and minimized trace. Browser tests exercise real event wiring separately. Do not rely on real sleeps for boundary tests.


---

## File: `.agents/skills/mode-difficulty-selection-stress/SKILL.md`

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


---

## File: `.agents/skills/question-grading-stress/SKILL.md`

---
name: question-grading-stress
description: Adversarially audit technical correctness and answer evaluation across all four skills.
---

# Question Grading Stress

## Execution contract
Read AGENTS.md, the product brief and relevant existing skills. Inspect the actual repo, scripts and running app before testing. Use the existing stack; prefer unit tests for pure rules, integration tests for persistence and browser tests for visible behavior. If Playwright or a browser is unavailable, record the limitation; do not substitute a claimed pass. Use isolated synthetic data, temporary browser profiles, injected clocks and deterministic seeds. Never alter real player history or stress a public deployment without permission. Reproduce first, capture evidence, fix the smallest cause, add a regression and rerun affected suites. Record expected/actual, seed, browser, commands, evidence and PASS/FAIL/BLOCKED/NOT RUN. Do not weaken assertions to get green tests.

## Audit procedure
Independently solve each demo question and verify the explanation against constraints; prioritize full audit of demo bank, then stratified coverage of larger banks. For each item record primary skill, difficulty, expected answer, acceptable alternatives, counterexample, complexity assumptions and family ID. Separate content defects from grader defects.
## Technical cases
- Data structures: empty/singleton, duplicates, ordering, collisions, amortized versus worst-case, directed/undirected graph assumptions.
- Algorithms: negative weights, disconnected graphs, duplicates in search, greedy counterexamples, DP base cases, recursion termination; multiple valid solutions under stated constraints.
- Problem solving: trace actual language semantics, off-by-one, mutation, overflow where relevant, input constraints and minimal failing examples.
- Complexity: nested dependent loops, logarithm bases, amortized costs, auxiliary vs total space, recursion stack, expected vs worst-case. Reject claims that lack required assumptions.
## Grader attacks
Test capitalization, whitespace, punctuation, Unicode normalization, Big-O notation variants, aliases, near-misses, negation, contradictory multi-answer strings, empty/huge input and markup-like text. Never grade by unsafe substring or execute arbitrary input. Use explicit accepted aliases and question-specific equivalences; ambiguous valid alternatives require review, not forced rejection. For code questions use safe fixtures or an existing sandbox only, never eval arbitrary submissions.
## Gate
No incorrect canonical solution or known unfair grader in enabled demo content. Test positive and negative fixtures per question, record reviewed count and remaining bank; quarantine disputed items and ensure selection still works.


---

## File: `.agents/skills/audio-lifecycle-stress/SKILL.md`

---
name: audio-lifecycle-stress
description: Test underwater ambience, music and sound effects across lifecycle and permission failures.
---

# Audio Lifecycle Stress

## Execution contract
Read AGENTS.md, the product brief and relevant existing skills. Inspect the actual repo, scripts and running app before testing. Use the existing stack; prefer unit tests for pure rules, integration tests for persistence and browser tests for visible behavior. If Playwright or a browser is unavailable, record the limitation; do not substitute a claimed pass. Use isolated synthetic data, temporary browser profiles, injected clocks and deterministic seeds. Never alter real player history or stress a public deployment without permission. Reproduce first, capture evidence, fix the smallest cause, add a regression and rerun affected suites. Record expected/actual, seed, browser, commands, evidence and PASS/FAIL/BLOCKED/NOT RUN. Do not weaken assertions to get green tests.

## Scenarios
- Fresh browser with autoplay blocked; audio unlock only after user gesture. Rejected play()/decode promises, missing file, slow fetch, offline, unavailable audio context. Game remains playable and no uncaught rejection.
- Mute before first dive, during crossfade, during warning and correct-answer cue; change volume rapidly; refresh settings; toggle sound on/off 30 times. No accidental audible playback while muted, no stacked loops, clipping or unbounded node count.
- Rapid zone changes, replay/exit, tab hide/resume, route unmount, sleep/wake, headphones/Bluetooth changes where physically testable. Verify cleanup of timers/listeners/audio nodes; no stale cue after run changes.
- Low oxygen cue plays at defined cadence only, never in untimed/feedback; correct/wrong cues occur once per committed outcome. Sprint neutral cues never disclose grading. Sound never gates timer, score or transition.
## Measurements
Instrument active loops/nodes and event counts; compare baseline after repeated runs. Manual headphone check for harsh transitions, warning fatigue and balance; do not infer subjective quality from unit tests. Verify asset provenance and user controls. Record real-device audio checks separately from mocked browser tests.


---

## File: `.agents/skills/ocean-animation-performance-stress/SKILL.md`

---
name: ocean-animation-performance-stress
description: Stress pixel-art rendering, transitions, resource use and degraded assets.
---

# Ocean Animation Performance Stress

## Execution contract
Read AGENTS.md, the product brief and relevant existing skills. Inspect the actual repo, scripts and running app before testing. Use the existing stack; prefer unit tests for pure rules, integration tests for persistence and browser tests for visible behavior. If Playwright or a browser is unavailable, record the limitation; do not substitute a claimed pass. Use isolated synthetic data, temporary browser profiles, injected clocks and deterministic seeds. Never alter real player history or stress a public deployment without permission. Reproduce first, capture evidence, fix the smallest cause, add a regression and rerun affected suites. Record expected/actual, seed, browser, commands, evidence and PASS/FAIL/BLOCKED/NOT RUN. Do not weaken assertions to get green tests.

## Scenarios
- Jump through all earned depth zones, rapid continue/exit/restart, resize/rotate during descent, reduce-motion toggle mid-run, hidden tab and resume. Visual depth catches up without changing earned depth or advancing timer early; no stuck overlay, missing controls or duplicate animation events.
- Missing/corrupt images, slow network, blocked fonts, failed sprite decode. Use accessible fallback and preserve question usability; no horizontal overflow or layout shift that hides submit.
- Test 320/375/768/1440px and landscape, mobile CPU throttling where supported, DPR 1/2/3. Inspect nearest-neighbor pixel rendering where intended, text legibility and safe areas. Avoid decorative motion intercepting inputs.
## Measurement protocol
Use production build; record browser, hardware, viewport, throttle, cache state. Measure three cold and warm starts, trace answer-to-feedback latency and animation frame times, compare heap/DOM/listener counts after 20 repeated runs. Suggested budgets on documented reference device: p95 answer feedback <=200ms, p95 frame time <=33ms during descent, no sustained resource growth after cleanup. Report actual values and limitations; thresholds are proposed, not guaranteed across hardware.
- Reduce motion removes nonessential movement; hidden tab pauses decorative motion, not timed deadline. No animation completion event is required to commit a grade. Use bounded transitions/fallback if animations are interrupted.


---

## File: `.agents/skills/learning-analytics-integrity-stress/SKILL.md`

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


---

## File: `.agents/skills/adaptive-recovery-stress/SKILL.md`

---
name: adaptive-recovery-stress
description: Challenge recommendations, review schedules and mastery progression.
---

# Adaptive Recovery Stress

## Execution contract
Read AGENTS.md, the product brief and relevant existing skills. Inspect the actual repo, scripts and running app before testing. Use the existing stack; prefer unit tests for pure rules, integration tests for persistence and browser tests for visible behavior. If Playwright or a browser is unavailable, record the limitation; do not substitute a claimed pass. Use isolated synthetic data, temporary browser profiles, injected clocks and deterministic seeds. Never alter real player history or stress a public deployment without permission. Reproduce first, capture evidence, fix the smallest cause, add a regression and rerun affected suites. Record expected/actual, seed, browser, commands, evidence and PASS/FAIL/BLOCKED/NOT RUN. Do not weaken assertions to get green tests.

## Fixtures and expectations
Cold start -> mixed practice, no fabricated weakness. All timeouts -> pacing/untimed recommendation only if evidence threshold met; no knowledge penalty. All wrong -> targeted review; one wrong -> early signal, not definitive weakness. All strong -> next-tier option, no job-readiness claim. Mixed and conflicting results -> explain ranking, sample and context; deterministic ties.
- Recovery proposed mix 4 novel target questions, 2 due review, 1 transfer; test inventory scarcity, duplicate families, stale IDs, unavailable versions, insufficient due items and user override. No duplicate IDs or silent unrelated substitutions; disclose actual mix or disable/offer explicit alternate.
- Review schedule: incorrect due next UTC day; successive correct reviews 3/7/14 days capped; incorrect resets; skips/timeouts no advancement/reset. Test UTC boundaries, repeated commit, refresh, clock changes, overdue items and cleared history. A fresh non-review correct must not accidentally advance a review interval.
- Difficulty suggestion needs >=5 comparable distinct families, >=80% next tier or <60% current/lower; no automatic mid-run changes. Verify hard/untimed vs easy/timed not conflated.
## Gate
Every recommendation points to an available action or honest fallback, includes reason and evidence count, updates after completed eligible run, does not change Daily content/streak. Independently calculate expected due dates and selection sets; test seeded reproducibility and idempotency.


---

## File: `.agents/skills/persistence-daily-rollover-stress/SKILL.md`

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


---

## File: `.agents/skills/accessibility-device-chaos-stress/SKILL.md`

---
name: accessibility-device-chaos-stress
description: Verify keyboard, touch, assistive technology and layout under interruptions.
---

# Accessibility Device Chaos Stress

## Execution contract
Read AGENTS.md, the product brief and relevant existing skills. Inspect the actual repo, scripts and running app before testing. Use the existing stack; prefer unit tests for pure rules, integration tests for persistence and browser tests for visible behavior. If Playwright or a browser is unavailable, record the limitation; do not substitute a claimed pass. Use isolated synthetic data, temporary browser profiles, injected clocks and deterministic seeds. Never alter real player history or stress a public deployment without permission. Reproduce first, capture evidence, fix the smallest cause, add a regression and rerun affected suites. Record expected/actual, seed, browser, commands, evidence and PASS/FAIL/BLOCKED/NOT RUN. Do not weaken assertions to get green tests.

## Matrix
Chromium, Firefox, WebKit if available; 320/375/390/768/1440px, portrait/landscape, 200% zoom, large text, virtual keyboard, reduced motion, muted sound, slow network. Emulation is not a physical device; explicitly label real-device and screen-reader checks.
- Complete every enabled primary flow using keyboard only; focus moves predictably, Enter submits once, no focus traps except intentional modal with escape/return focus. Touch targets preferably >=44 CSS px; no hover-only interactions. Mobile keyboard cannot cover input or submit; code scrolls within card.
- Accessible names, semantic controls, visible focus, contrast (WCAG AA target 4.5:1 normal, 3:1 large text), noncolor feedback; decorative art hidden from accessibility tree. Live region announces meaningful outcomes once, not every timer tick. Sprint announcements neutral. Untimed alternative discoverable; assess timed accessibility limitations honestly.
- Rotate while answering, background/foreground, browser back, interrupted asset load, blocked clipboard, OS reduced motion, long question/answer text. No lost answer or trapped navigation beyond documented timer rules.
## Gate
Use automated accessibility scan if installed plus manual keyboard review; do not claim WCAG conformance from scan alone. Record screenshots and reproduction for every blocker, device coverage and untested assistive tech.


---

## File: `.agents/skills/demo-failure-rehearsal/SKILL.md`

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


---

## File: `STRESS_REPORT_TEMPLATE.md`

# Stress campaign report
- Commit/build/environment:
- Commands and exit codes:
- Scope and unsupported features:
- Browser/device/clock/seed:

| ID | Skill | Severity | Expected | Actual | Status | Evidence | Regression |
|---|---|---|---|---|---|---|---|
| ST-001 | | | | | NOT RUN | | |

## Coverage
Report actual executed/pass/fail/blocked/not run counts, mode matrix, question audit sample, randomized seeds and performance measurements.

## Remaining risks and fixes
List reproduction, affected paths, changed files, retest evidence and owner if known.

## Release decision
GO / NO GO / NOT ASSESSED. Explain unmet gates, scope exclusions and demo fallback. Never infer success from unexecuted tests.
