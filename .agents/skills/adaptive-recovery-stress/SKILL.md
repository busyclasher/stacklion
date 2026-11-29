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
