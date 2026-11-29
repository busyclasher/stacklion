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
