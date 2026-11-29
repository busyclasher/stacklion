# Deep Dive: stress campaign report

## Environment and commands
- **Baseline:** commit `5690b34` ("first base of game"). The fixes below are uncommitted working-tree changes on top of it.
- **Machine:** Apple M1, 8 GB, macOS (Darwin 24.4).
- **Browser:** Google Chrome 158.0.8127.37, headless, driven by `playwright-core` 1.65.1. A fresh browser context is used for every scenario.
- **Clock:** Playwright's fake clock (`clock.install` / `pauseAt` / `fastForward`) for every timing case. Unit tests inject `now`.
- **Seeds:** model test seeds 1–200. Daily seed is `daily:<UTC date>:v1`.

### Final run (all exit 0)

| Command | Result |
| --- | --- |
| `npm test` (Vitest) | 6 files, **167 / 167 passed** |
| `npm run typecheck` | exit 0 |
| `npm run build` | exit 0 (JS 309 kB, 99.9 kB gzip) |
| `npm run qa` (dev server) | exit 0: original journeys at 4 viewports |
| `npm run stress` (dev server) | **23 / 23 passed** → `docs/qa/stress-browser-results.json` |
| `npm run rehearsal` (production build via `vite preview`) | **13 steps passed, 0 console errors** → `docs/qa/rehearsal-results.json` |
| `npm run perf` (production build) | measurements below → `docs/qa/perf-results.json` |
| Lint | **NOT RUN**: no linter is configured, and none was added |

**Before evidence:** the first stress run on unmodified code passed 11 / 19 (`docs/qa/stress-browser-results.before.json`). One of those 8 failures was a bug in the test harness (ST-P06), which was fixed in the test. Screenshots are in `qa-screenshots/stress/` and `qa-screenshots/rehearsal/` (gitignored; regenerate with the commands above).

### Scope (agreed with the user, see DECISIONS.md)
Only features that exist were tested: **Daily** and **Practice** (timed and untimed), grading, persistence, sound effects, the canvas scene, accessibility and the production build.

**NOT RUN, because the features don't exist:** Explorer, Focus, Interview Sprint and Recovery modes; difficulty and skill filters; learning analytics and skill sonar; recommendations and review schedules; background music, ambience and the low-oxygen cue.

Also not tested: Firefox, WebKit, real phones, screen readers, and the Vercel deployment.

## Prioritised bug report

| ID | Skill | Sev | Expected | Actual (before) | Root cause | Fix | Status | Regression |
|---|---|---|---|---|---|---|---|---|
| ST-P04 | persistence | **P0** | Completed Daily result can't be lost | A stale second tab acting on its old run **erased the completed Daily record** | Each write saved the tab's own in-memory copy wholesale, so records written by other tabs were dropped | `writeSave` re-reads storage and merges, so stored completed records are immutable and always kept. A `storage` listener plus `detectDailyConflict` sends a stale tab home with an explanation | FIXED | unit `mergeForWrite`/`detectDailyConflict` (8 tests), browser ST-P04 |
| ST-P03 | persistence | P1 | A second tab resumes the same Daily | A second tab pressing Begin **created a new run with a fresh deadline**, a way to get free time and overwrite progress | `startDaily` used the page's stale in-memory save | `startDaily` re-reads storage before deciding to resume, view or create | FIXED | browser ST-P03, unit `replaced-elsewhere` |
| ST-P01 | rollover | P1 | A Daily started before 00:00 UTC is pinned to its start date | **Silently discarded on reload after midnight** | `initialSave` dropped any active Daily whose date ≠ today | Keep a pinned Daily, credit it to its start date, then unlock today's Daily. The landing screen labels it ("Resume Dive · 2026-11-28") | FIXED | browser ST-P01 |
| ST-P05 | persistence | P1 | Retiring a question never deletes history | Completed records containing a retired question ID were **deleted on load**, losing the streak (and would have crashed the results view) | Clean-up on load deleted records with unknown IDs | Records are kept. The dive log shows "This question has been retired". Only an unfinished run with missing questions is abandoned, with a notice | FIXED | browser ST-P05 |
| ST-P02 | persistence | P1 | A failed write is surfaced to the player | Quota or blocked writes mid-run were **silent** | `persist` ignored `writeSave`'s result | Track `saveFailed`. Show a banner in-run and a notice on the landing screen | FIXED | browser ST-P02 |
| GR-01 | grading | P1 | iOS smart quotes accepted | `“123”` was graded **incorrect** | Quote stripping only handled ASCII quotes | `cleanInput()` maps smart quotes to ASCII | FIXED | `grading.stress.test.ts` |
| GR-02..04 | grading | P2 | Unicode minus `−4`, full-width IME input `Ｏ(ｎ log ｎ)` and pasted zero-width characters are accepted | All three graded **incorrect** | No input-method clean-up | The same narrow `cleanInput()`, deliberately not NFKC, so `n²` ≠ `n2` | FIXED | `grading.stress.test.ts` |
| ST-G04 | a11y | P2 | Keys go only to the modal while it is open | Number keys **changed the answer behind the open Exit dialog** | Global keydown handler ignored modals | Ignore keys while `dialog[open]` | FIXED | browser ST-G04 |
| ST-A02 | a11y | P2 | Touch targets ≥ 44 px | Settings toggles 36 px, Exit 40 px | CSS min-heights | Raised to 44 px | FIXED | browser ST-A02 |
| PERF-01 | perf | P2 | No long frames on interaction | One-off long animation frames on first load (108 ms at 1×, 366 ms at 4× CPU) and on the first click that starts a run (91 ms / 143 ms) | Initial scene layer generation and the first React render | **Not fixed**: one-off, off the per-round path | OPEN (accepted) | measured by `npm run perf` |

**Harness defects found and fixed in tests (not in the app):** ST-P06 touched `sessionStorage` on `about:blank`. ST-P02's regex missed the "isn't being saved" wording, though the banner was present (screenshot `P02-quota.png`). ST-P05 and ST-U01 clicked a visually hidden switch input instead of its label. ST-A05 assumed one Tab reaches the answer, but code blocks are intentionally focusable for scrolling. No assertion was removed or loosened beyond the stated wording and locator fixes.

## Coverage matrix

| Area (skill) | What ran | Count | Result |
|---|---|---|---|
| Game state race (model) | Seeded adversarial sequences vs an independent reference model: submit, skip, timeout, continue, beginRound, refresh/rehydrate through `parseSave`, stale round, future round, foreign run, deadline ±1 ms, clock jumps backwards | **200 seeds × 90 steps** (194 reached results) | PASS. Sensitivity check: a 1 ms mutation in the model's boundary was caught with a 3-step minimal trace |
| Game state race (unit) | Double submit, Enter+click, exactly at deadline, deadline −1 ms, stale timeout, untimed, double Continue, final Continue, 0/3/6/7 correct ranks and zones, refresh recovery | 27 | PASS |
| Game state race (browser) | ST-G01 boundary via paused fake clock; G02 double-click, `requestSubmit`+click×2, tap+click, double Continue; G03 hidden past deadline; G05 exit and resume after expiry; G06 reduced motion 7/7; G08 resize + exit mid-descent | 7 | PASS |
| Modes | Daily (timed), Practice timed and untimed; ST-G07 practice never touches Daily/streak; Explorer/Focus/Sprint/Recovery | 3 modes run; 4 NOT RUN | PASS / NOT RUN |
| Persistence and rollover | Malformed JSON, wrong schema, future version, invalid fields; quota mid-run; storage denied; two tabs (begin race, stale overwrite); midnight crossing; retired IDs; idempotent completion; streaks across gaps | unit 21, browser 7 | PASS |
| Question content | All 43 questions: structure, exactly one correct choice, all aliases; **14 code-trace snippets executed** (node/python3); **8 non-trace claims executed** in Python (coin greedy, binary-search loop, recursion limit, amortized doubling, heapify, quickselect n(n−1)/2, n·2ⁿ, memo calls) | 43 / 43 structurally; 22 executable claims | PASS. Theory-only claims (Dijkstra bound, α(n), Ω(n log n), master theorem) were reviewed by hand, not executed |
| Grader attacks | Spacing/NBSP, case, superscripts, smart quotes, Unicode minus, full-width, zero-width, contradictory multi-answers, negation, 45 kB input, markup, prototype keys, cross-question canonicals for all 13 typed questions | 52 | PASS after GR fixes |
| Audio (SFX only) | Instrumented AudioContext: 0 contexts/oscillators while muted through a full dive; 30 toggles → 1 context, 15 oscillators (one per "on") | 1 scenario | PASS. Music, ambience and low-oxygen cue: NOT RUN (don't exist). No real-device listening |
| Animation and degraded assets | Canvas unavailable (`getContext` → null) still playable; offline after load; reduced motion; resize mid-descent | 4 | PASS |
| Accessibility and device | Overflow at 320/375/390/768/1440 + 844×390 landscape + 720×450 (≈200 % zoom); touch targets; live-region mutations over 20 s of countdown (≤1); keyboard-only 7-round Daily with focus checks; Escape returns focus; clipboard denied fallback; WCAG contrast of 15 colour pairs (min 5.15:1) | 6 scenarios + contrast | PASS. Screen readers, real phones, Firefox/WebKit: NOT RUN |
| Demo rehearsal (production build) | Clean profile → Daily correct/wrong/timeout/skip → refresh mid-question → results → review → share → practice → home → returning profile Daily lock → next UTC day + streak | 13 steps | PASS |

## Performance measurements
Production build, `vite preview` on localhost, headless Chrome 158, Apple M1 8 GB, 1440×900 unless stated.

| Metric | 1× CPU | 4× CPU throttle |
|---|---|---|
| Answer click → feedback painted (n=21) | p50 27.2 ms · **p95 29.6 ms** · max 30.3 | p50 25.8 · **p95 27.7** · max 28.1 |
| App rAF work per frame during descent (n=432) | p50 0.5 ms · **p95 0.8 ms** · max 1.8 | p50 0.7 · **p95 1.3** · max 2.8 |
| App rAF work per frame overall | p95 0.8 ms · max 2.7 | p95 1.4 · max 6.4 |
| Long animation frames over 3 dives | 2 (load 108 ms, first run start 91 ms) | 3 (load 366 ms, run start 143 ms, 80 ms) |

**Frame interval caveat:** headless Chrome delivers animation frames at about 30 Hz, so the measured interval is 33.3 ms however much work each frame does. That figure says nothing about the app. The per-frame work numbers above are the meaningful measure.

- **Startup (localhost, so network-free):** cold, time until the Begin button is visible: 276 / 142 / 140 ms. Warm reload: 107 / 101 / 100 ms. First contentful paint was not reported by headless Chrome.
- **Resources over 20 repeated dives (390×844, GC forced before each sample):** heap 4.46 → 4.87 MB; DOM nodes 636 → 636; listeners 181 → 181; canvases 1 → 1. No sustained growth.

## Remaining risks and limitations
1. **Clock changes:** deadlines use wall-clock time (`Date.now`) so they survive refreshes. Moving the device clock backwards grants extra time. It's inherent to a local-only game, and documented rather than fixed.
2. **Two tabs:** conflicts are detected and reconciled after the fact (storage events plus a check before each Daily transition), not locked. In a narrow window, two tabs acting within the same millisecond could both commit a round before the event arrives. The completed record still can't be erased. localStorage isn't transactional and this isn't anti-cheat.
3. **Browsers and devices:** Chrome only (headless). Not tested: Firefox, Safari/WebKit (including iOS smart-punctuation behaviour on a real keyboard, simulated only in unit tests), real phones and the on-screen keyboard, screen readers (VoiceOver/NVDA), and real audio output.
4. **Gauge labels** over the animated scene weren't contrast-measured. They're decorative (`aria-hidden`), and depth is also shown in the HUD text.
5. **One-off long frames** on first load and first run start (PERF-01).
6. **Question difficulty and time limits** haven't been calibrated with real players. The executed checks cover correctness, not fairness of timing.
7. **Vercel:** the live deployment hasn't been tested, and still runs the pre-fix build until redeployed.

## Release decision: **GO** (for the local / production-build demo of Daily + Practice)
All gates for the enabled scope are met:
- zero open P0 or P1 defects
- all enabled-mode smoke and rehearsal steps pass on the production build
- no uncaught exceptions on any route in 23 browser scenarios and the rehearsal
- score integrity holds across 200 seeded adversarial sequences

This decision covers **only** the features that exist. Every planned feature listed under Scope is NOT ASSESSED. The live Vercel URL needs a redeploy to pick up these fixes before it's used for a demo.

**Fallback:** `npm run build && npx vite preview` locally. Reset the demo profile with a fresh browser profile or by clearing the `deepdive:v1` key.
