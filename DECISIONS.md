# Deep Dive — product decisions log

`AGENTS.md` names `DEEP_DIVE_PROTOTYPE.md` as the source of truth, but that file was
**not present** in the repository or the skill pack when this prototype was built.
The rules below come from `AGENTS.md` and `.agents/skills/*`. Where the skills refer to
"the brief" without stating a value, the value chosen here is an **assumption**, marked (A).
When the real brief turns up, compare it against this list and change whatever differs.

## Fixed rules (stated in AGENTS.md / skills)
- Seven rounds per dive.
- Correct answer: +100 XP and +1,000 m. Incorrect, skipped or timed-out answer: 0 XP, 0 m, and no descent.
- One grade per question. The deadline is authoritative: a submission at or after it counts as a timeout.
- Difficulty follows the question index; the scene art follows earned depth.
- No lives, speed bonuses or early elimination.
- Daily IDs come from the UTC date. Practice can be replayed. Local-first, no backend.
- 3 correct → Twilight scene + "Reef Explorer"; 6 correct → "Abyss Navigator"; 7 correct → "Master Diver".

## Assumptions (A)
| Topic | Decision |
| --- | --- |
| Depth zones (by earned depth) | 0 m Surface · 1,000–2,000 m Sunlit Reef · 3,000–4,000 m Twilight · 5,000 m Deep Sea · 6,000–7,000 m Abyss |
| Ranks | 0 Surface Swimmer · 1–2 Snorkeler · 3–4 Reef Explorer · 5 Deep Sea Wanderer · 6 Abyss Navigator · 7 Master Diver |
| Difficulty schedule | Rounds 1–2 easy, 3–5 medium, 6–7 hard |
| Timer | Shown as "oxygen". Each question sets its own limit (roughly 30–90 s). Practice can be switched to untimed. |
| Daily selection | Hash of `(UTC date, bank version)` → 2 easy, 3 medium, 2 hard picked from IDs sorted in a stable order. The question IDs, bank version and deadline are frozen for the active daily run. |
| Daily replay | One graded attempt per UTC day. After finishing, the results stay viewable for that day and practice is still available. |
| Depth scale | The metres are game units (1,000 m per correct answer), not real ocean depths. |
| Sound | Synthesised Web Audio effects, off by default, turned on with an explicit toggle. |
| Share | Copies a plain-text result to the clipboard. If the clipboard is blocked, shows the text so it can be selected and copied by hand. |
| Persistence | Versioned `localStorage` key `deepdive:v1`. Stores the active daily run, the last 60 completed dailies and settings. Practice runs are not persisted. |

## Stress-campaign decisions (2026-11-29, confirmed by the user)
| Topic | Decision |
| --- | --- |
| Scope | Test only features that exist (Daily + Practice). Explorer/Focus/Sprint/Recovery, analytics, recommendations, music and ambience are **NOT RUN**, not built. |
| Daily timers | Keep per-question limits (40–90 s, longer for typed answers). The stress pack's proposed 30/45/60 s is not adopted. |
| Run crossing UTC midnight | A Daily is pinned to the UTC date it started on and credited only to that date. Today's Daily is separate. |
| Browsers | Chrome only (system install via playwright-core). Firefox/WebKit not tested. |
| Test target | Local dev and local production build (`vite preview`). The Vercel deployment is not tested. |
