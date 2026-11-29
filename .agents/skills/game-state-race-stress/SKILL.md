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
