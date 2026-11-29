---
name: implementation-review
description: >-
  Plan, implement, or review a focused feature in Deep Dive, preserve existing behavior, and keep prototype scope under control.
---

# Implementation Review

## Working agreement
1. Read `DEEP_DIVE_PROTOTYPE.md`, repository instructions and current source. Treat the product brief as the contract; these skills describe execution practices, not new requirements.
2. Inspect git status if available. Preserve unrelated user changes. Identify reusable components before creating new ones.
3. Select the smallest playable vertical slice. Define acceptance criteria and dependencies, then implement and verify. Do not replace a working project with a new scaffold without a clear need.
4. Keep data, pure game rules, UI and art layers separate. Prefer existing dependencies and patterns. Add a dependency only when its benefit is clear and document why.
5. Use real controls and behavior. Omit unavailable features or label them honestly; never ship decorative buttons that imply working services. Do not quietly add auth, payments, analytics, external APIs, AI grading, multiplayer or remote code execution.
6. Run relevant checks after changes. Inspect the diff; remove debug output, abandoned files and dead code you introduced. Update README only as necessary.

## Priority order
P0: start, answer, grade, explain, descend, finish and replay; mobile and keyboard access.
P1: distinctive five-zone artwork, daily persistence, share result, settings and polish.
P2: expanded question bank, streaks, history and optional extras.

## Feature definition of done
- Acceptance criteria demonstrated by tests or documented manual verification.
- No known regression in the core journey; new behavior handles failure states.
- Any placeholder, unsupported environment or untested path is named.
- Concise handoff: what changed, key files, how to run, checks actually performed, and next recommended action.

When the specification conflicts with code or a requested change, identify the conflict and make the smallest reasonable reversible choice. Do not silently change scoring, daily rules or question semantics. If the user explicitly changes the product rules, update the brief or record the decision alongside the implementation.
