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
