---
name: coding-question-authoring
description: >-
  Create, review, or expand interview-prep question fixtures and grading rules, including algorithm patterns, complexity, code tracing, bugs, and edge cases.
---

# Coding Question Authoring

## Workflow
1. Read the question schema and seed set in the product brief; match the repository's actual schema.
2. Select a learning objective, difficulty, expected answer time and format. Ask one thing per round.
3. Write an original prompt with all necessary constraints, language assumptions and complexity conventions. Prefer focused questions that can be answered within the allotted timer rather than full coding tasks.
4. Solve independently. For code tracing, execute a safe local snippet or manually trace it with a documented example. For complexity, state the variable and worst-case/expected/amortized qualifier. For edge cases, demonstrate the failure and expected behavior.
5. Choose a deterministic grading strategy. Multiple choice should have one best answer. Typed answers should have a curated alias set and narrowly scoped normalization; avoid substring matching or accepting a broader algorithm family when specificity matters.
6. Write a concise explanation: answer, reasoning and transferable takeaway. Add optional follow-up topic or original practice prompt. Do not scrape or copy proprietary LeetCode question text.
7. Add fixtures and validation tests; do not change a published daily's question IDs or meanings in place. Version content changes.

## Authoring checklist
- [ ] Stable unique ID, topic, difficulty, time limit and answer format.
- [ ] Prompt includes input constraints and what is being asked.
- [ ] Exactly one defensible grading target (or all legitimate aliases explicitly accepted).
- [ ] Distractors are distinct and plausible, not trick wording or overlapping answers.
- [ ] Every answer and explanation is technically correct.
- [ ] Examples are small enough for a phone; code blocks use explicit language.
- [ ] Correct and incorrect answer examples are covered by automated grading tests.
- [ ] Daily selection has enough unique questions per difficulty tier; otherwise retain a labeled fixed demo.

## Examples of ambiguity to avoid
- “Complexity of hash lookup?” Specify expected average time under normal hashing or ask about worst case.
- “Best sorting algorithm?” State stability, memory and input requirements.
- “Which technique solves this?” Specify constraints and accept equivalent techniques only if they satisfy them.
- Do not normalize mathematical operators or meaningful punctuation indiscriminately: O(n log n) is different from O(log n).

For bulk content, deliver a table of counts by difficulty/topic, fixtures changed, verification performed and any questions needing a human review. Do not imply that difficulty or interview outcomes are empirically calibrated before playtesting.
