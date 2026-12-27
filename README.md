# Deep Dive

**[Play it in your browser](https://deep-dive-virid-pi.vercel.app)**

![Deep Dive gameplay: a pixel-art diver in the Twilight Zone at 3,000 m, next to a multiple-choice question about building a binary heap](docs/images/gameplay.png)

A browser game for practising coding interview questions. Each dive is seven rounds. Every correct answer earns 100 XP and takes the diver 1,000 m deeper, through five pixel-art zones: Surface, Sunlit Reef, Twilight Zone, Deep Sea and The Abyss.

[Play Deep Dive](https://deep-dive-virid-pi.vercel.app/)

It runs entirely in the browser. Progress is kept in `localStorage`, and there is no backend or network service.

## Run it

```bash
npm install
npm run dev          # http://localhost:5173
```

## Modes
- **Daily**: the same seven questions for everyone on a UTC day. One graded attempt, streaks.
- **Explorer**: mixed or single-difficulty practice. Untimed by default.
- **Focus**: one of four skills (complexity, data structures, algorithms, problem solving) at any difficulty. Small filters become labelled short drills.
- **Interview Sprint**: seven timed questions with no feedback until the results.
- **Recovery**: missed skills, questions due for review and one transfer question. Unlocks after a miss.
- **Dive Log**: a skill sonar for the four skills over the last 30 days, a pacing hint, totals and recent dives.
- **Field Guide**: 18 sea creatures and landmarks, logged as your deepest single dive reaches their depth. A perfect dive finds the sunken chest.
- **Audio**: a looping background music track, on by default from the first tap and muffled with depth. Generated ocean ambience and a soft low-oxygen cue are off by default.

Rules and edge cases are in `DECISIONS.md`.

## Checks

```bash
npm test             # Vitest: reducer/timer invariants, storage guards, grading, daily selection, and execution of every code-trace snippet (node + python3)
npm run typecheck
npm run build
npm run qa           # needs the dev server running and Google Chrome installed: browser journeys + screenshots in qa-screenshots/
npm run stress       # dev server: 23 adversarial browser scenarios (fake clocks, two tabs, storage faults, keyboard, a11y)
npm run rehearsal    # production build via `npx vite preview --port 4173`: full demo script
npm run perf         # production build: latency, per-frame work, memory growth
npm run modes        # dev server: practice-mode browser checks (Explorer, Focus, Sprint, Recovery)
npm run audio        # dev server: audio lifecycle checks (off by default, mute, hidden tab, autoplay block, cue cadence)
npm run guide        # dev server: Field Guide checks (unlocks, results callout, persistence, backfill, layout 320–1440, keyboard)
```

Stress campaign results are in `docs/qa/stress-report.md`.

## Layout

- `src/game/`: pure rules (reducer, grading, daily selection, storage), all independent of React.
- `src/content/questions.ts`: the question bank. Bump `BANK_VERSION` whenever the bank's meaning changes.
- `src/art/`: original pixel art (sprites, bitmap font) and the layered canvas renderer.
- `src/components/`: React screens and the HUD.
- `DECISIONS.md`: product rules and the assumptions made in place of the missing `DEEP_DIVE_PROTOTYPE.md`.
- `AGENTS.md` and `.agents/skills/`: agent working instructions.
