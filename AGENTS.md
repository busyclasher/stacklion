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
