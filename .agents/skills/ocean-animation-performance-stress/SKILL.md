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
