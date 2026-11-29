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
