# Deep Dive — agent working instructions

## Source of truth
Read `DEEP_DIVE_PROTOTYPE.md` before implementation. It defines the product, gameplay, design, scope and acceptance criteria. The skills in `.agents/skills/` supplement it with execution and verification procedures. Explicit user changes override these defaults; record any changed product decisions. If this repository already has an AGENTS.md, merge these instructions rather than replacing it.

## Route work to the relevant skill
| Task | Read |
| --- | --- |
| Plan or implement a feature | `.agents/skills/implementation-review/SKILL.md` |
| UI, illustration, art assets, responsive screens | `.agents/skills/pixel-ocean-ui/SKILL.md` |
| Game loop, scoring, timer, daily state | `.agents/skills/gameplay-state/SKILL.md` |
| New questions or answer validation | `.agents/skills/coding-question-authoring/SKILL.md` |
| Animation, parallax, audio | `.agents/skills/motion-and-audio/SKILL.md` |
| Review, test, or prepare a demo | `.agents/skills/prototype-qa/SKILL.md` |

Use the implementation and QA skills for substantial changes and load the others as relevant. If the agent does not discover skills automatically, open their SKILL.md files directly.

## Non-negotiable prototype rules
- Playable vertical slice first, immersive pixel-art ocean second, extra features third.
- Seven rounds, 100 XP and 1,000m for a correct answer; no descent for an incorrect answer. Only change these rules with explicit product direction.
- One grade per question, authoritative deadline, readable explanations, keyboard and mobile support.
- Original or licensed artwork, no copied Krillion assets or proprietary question text.
- Keep the app local-first and avoid new services unless requested. No dead buttons or fake completed features.
- Report what was actually built, what checks actually ran and what remains unverified.

## Suggested first task
Read the brief and relevant skills. Inspect the repository. Implement the smallest end-to-end playable seven-round dive with original placeholder ocean art, accurate timer/scoring, feedback, results and replay. Verify core behavior before expanding to five polished depth zones and daily persistence.


## Stress testing (merged from AGENTS_STRESS.md)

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
