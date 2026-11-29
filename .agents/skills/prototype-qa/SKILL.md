---
name: prototype-qa
description: >-
  Verify Deep Dive before delivery; use after substantial changes, before demos, and when asked to review responsiveness, accessibility, reliability or performance.
---

# Prototype Qa

## Test setup
Inspect package scripts and README. Run existing lint, typecheck, tests and production build where available. Start the app using documented commands. Avoid modifying configuration merely to silence failing tests. Record exact commands and outcomes.

## Critical browser journeys
| Scenario | Expected result |
| --- | --- |
| New visitor | Landing loads; Begin Dive works; timer starts on first interactive prompt |
| Seven correct | 700 XP, 7,000m, Master Diver, seven results |
| Seven wrong/skip/timeout | 0 XP, 0m; all rounds remain playable |
| Three correct | 300 XP, 3,000m; Twilight scene; Reef Explorer rank per brief |
| Six correct | 600 XP, 6,000m; Abyss Navigator |
| Double submit / deadline collision | One outcome only; expired submission is timeout |
| Refresh active daily | Same question/deadline or explicit recovery; no free timer reset |
| Reload completed daily | View results; practice still available |
| Corrupt storage / clipboard denied | No crash; useful fallback or notice |
| Untimed practice | No expiry; complete and replay |

## Visual & accessibility checks
- Inspect 320x568, 390x844, 768x1024 and 1440x900, including the longest question, result review, and mobile keyboard. Check safe areas and scrolling.
- Keyboard-only: Tab, Shift+Tab, Enter, space/radio navigation; visible focus, sensible focus after transitions, no keyboard traps.
- Screen-reader semantics: prompt label, answer groups, phase/feedback announcements, readable depth/oxygen text. Do not announce every countdown tick. Decorative scenes hidden from accessibility tree.
- Test reduced motion and mute; correctness must not depend on sound or color. Check actual contrast; aim for WCAG AA normal text and focus indicators.
- Check missing/slow art assets, network offline after load where applicable, console errors, unexpected layout shifts, and long code snippets. Record measured results only.

## Severity and deliverable
P0: broken core loop, wrong grading/score, duplicate results, crash or inaccessible primary action. Fix before demo. P1: major responsive, accessibility or persistence defects. P2: polish, optional features and nonblocking issues.

Report in order: scope tested; commands/results; findings with reproduction steps and severity; screenshot references if available; fixes; remaining risks. Say explicitly when a browser, device, screen reader or test runner was unavailable. Never say all tests passed unless actually executed.
