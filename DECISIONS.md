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
| Timer | Shown as "oxygen". Each question sets its own limit (roughly 30–90 s). Each practice mode has its own oxygen-timer switch on its setup screen (see Practice modes below). |
| Daily selection | Hash of `(UTC date, bank version)` → 2 easy, 3 medium, 2 hard picked from IDs sorted in a stable order. The question IDs, bank version and deadline are frozen for the active daily run. |
| Daily replay | One graded attempt per UTC day. After finishing, the results stay viewable for that day and practice is still available. |
| Depth scale | The metres are game units (1,000 m per correct answer), not real ocean depths. |
| Sound | Synthesised Web Audio effects and ambience, generated in code (no audio files). Both off by default, each with its own toggle. See Audio below. |
| Share | Copies a plain-text result to the clipboard. If the clipboard is blocked, shows the text so it can be selected and copied by hand. |
| Persistence | Versioned `localStorage` key `deepdive:v1`. Stores the active daily run, the last 60 completed dailies and settings. Practice runs are not persisted mid-run (refresh or Exit loses them). Completed runs from every mode are logged to `history` (newest 500 rounds). |

## Stress-campaign decisions (2026-11-29, confirmed by the user)
| Topic | Decision |
| --- | --- |
| Scope | Test only features that exist (Daily + Practice). Explorer/Focus/Sprint/Recovery, analytics, recommendations, music and ambience are **NOT RUN**, not built. |
| Daily timers | Keep per-question limits (40–90 s, longer for typed answers). The stress pack's proposed 30/45/60 s is not adopted. |
| Run crossing UTC midnight | A Daily is pinned to the UTC date it started on and credited only to that date. Today's Daily is separate. |
| Browsers | Chrome only (system install via playwright-core). Firefox/WebKit not tested. |
| Test target | Local dev and local production build (`vite preview`). The Vercel deployment is not tested. |

## Practice modes (2026-11-29, user asked to "expand the UI with the md agents… different modes")
No expansion spec was provided, so these rules come from the stress-skill files in `.agents/skills/` (mode-difficulty-selection, adaptive-recovery, learning-analytics). Change them here if the product direction differs.

| Topic | Decision |
| --- | --- |
| Modes | Daily (unchanged) plus four practice modes: **Explorer**, **Focus**, **Interview Sprint**, **Recovery**. They replace the single "Practice dive" button. Each opens a setup screen with Start and Back. |
| Four primary skills | Complexity = `complexity`; Data structures = `data-structures`; Algorithms = `patterns`; Problem solving = `code-trace` + `bug-hunt` + `edge-cases`. Question topics are unchanged. |
| Explorer | Mixed (2/3/2 shape) or one difficulty. Untimed by default, timer switch available. Immediate feedback. |
| Focus | One skill × mixed/easy/medium/hard. Timed by default, timer switch available. Every option shows its eligible count. |
| Short drills | When a filter has fewer than 7 questions, Focus offers an explicit "short drill" of that many (1–6) with a proportional maximum (100 XP / 1,000 m each), labelled as such. No unrelated fillers. A filter with 0 questions disables Start and says why. Ranks only apply to full 7-question dives. |
| Interview Sprint | 7 questions in the 2/3/2 shape, always timed. No feedback screen, no descent, no XP or depth in the HUD, neutral pips, a neutral click sound and neutral live text ("2 of 7 locked in"). Everything is revealed on the results screen. Client-side only, so not secure competitive grading. |
| Recovery | Proposed mix of 2 due reviews + 4 from skills missed in the last 30 days + 1 from another skill. Unseen questions first. Shortfalls are filled from target skills and then other skills, and the actual mix is shown before the start and on results. Untimed by default. Locked (with the reason shown) until there is a miss in the last 30 days or a review is due. |
| Review schedule | Derived by replaying history. Incorrect → due the next UTC day, step reset. Correct when due → 3, then 7, then 14 days (capped). A correct answer to an item that is not due, or was never missed, changes nothing. Skips and timeouts change nothing. |
| History | Logged only when a run completes (Sprint included, after its reveal). One record per run+round. Merged across tabs by key. Practice never writes Daily locks, records or streaks. |
| Suggested next dive | Results show one suggestion with its reason: misses → Recovery; 2+ timeouts in a timed run → untimed Explorer ("pacing, not knowledge"); all correct → Sprint; otherwise Explorer. No readiness claims. |
| Removed setting | The global "Untimed practice" toggle is replaced by the per-mode timer switch. Old saves load fine (the key is ignored). |
| Not built | Difficulty-tier suggestions from 5+ families. |

## Audio (2026-11-29, user chose ambience + low-oxygen cue, generated in code)
| Topic | Decision |
| --- | --- |
| Ambience | "Ocean ambience" toggle, off by default. A looping brown-noise water bed (low-pass, slow swell) and a quiet two-sine drone, both re-tuned per zone with a ~2.5 s crossfade, plus occasional one-shot events: Surface gulls/bubbles, Reef bubbles/shimmer, Twilight whale calls, Deep sonar/creaks, Abyss low pulses. It gets darker and lower with depth. |
| Zone source | Ambience follows the zone the diver is *shown* in, so Interview Sprint stays at the surface until results and can't leak grading. |
| Bounds | 9 persistent nodes created once per page. At most 4 one-shot events live at a time, each disconnected after it ends. One AudioContext is shared with the effects. |
| Lifecycle | Starts only from a user gesture. If the browser blocks audio, it retries on the next tap or key press. Pauses (and stops scheduling events) while the tab is hidden. Web Audio missing or failing is ignored silently. |
| Low-oxygen cue | Part of "Sound effects". Two soft rising bubbles at 10, 8, 6, 4, 3, 2 and 1 s left in a timed question only. Never untimed, never after answering, never during feedback or descent. A cue more than 400 ms late (throttled tab) is dropped, so cues never stack on resume. Neutral, so it also plays in Sprint. |
| Mute | A Mute/Unmute button in the dive screen (shown when any sound is on) silences effects and ambience and is saved. The landing shows "Sound is muted · Unmute". Switching a sound on also lifts the mute. |
| Music | See Background music below. |

## Dive Log and skill sonar (2026-11-29, user asked to "start to expand on the UI")
Rules from `.agents/skills/learning-analytics-integrity-stress`.

| Topic | Decision |
| --- | --- |
| Entry | "Dive Log · skill sonar" button on the start screen. Empty state explains itself and offers an Explorer dive. |
| Window | Trailing 30 days from now (injected clock in tests). Only completed runs are in history. |
| Family | There are no family IDs in the bank, so each question ID is its own family. |
| Skill signal | Per primary skill: the latest answered outcome (correct/incorrect) for each distinct question. Skips and timeouts are not knowledge evidence. Retired IDs are ignored. Equal timestamps: the later record wins. |
| Status | 0 questions Unexplored · 1–4 Early signal (bar shown muted, "N more for a clearer signal") · 5+: below 60% Needs practice, 60–below 80% Developing, 80%+ Strong signal. Computed on exact ratios. Percentages display rounded down, so 79.9% never shows as 80%. The screen says these are practice signals, not a measure of interview readiness. |
| Pacing | Separate from skills. Flagged at 5+ timed rounds with 2+ timeouts, offering an untimed Explorer dive. Typical answer time = median over answered timed rounds. Records saved before this change have no timing data and are left out. |
| Run report | Every results screen shows "Answered N · X% accurate · S skipped · T out of oxygen". With nothing answered it says "No questions answered", never 0%. |
| Actions | Each skill row has a Focus link that presets that skill. |
| Clear history | Confirmation dialog. Clears practice history (Dive Log, Recovery, reviews) and keeps Daily results and the streak. A `historyClearedAt` timestamp stops another tab, or the cross-tab merge, from bringing cleared records back. |

## Background music (2026-11-29, user supplied `audio/Seabed_Drift_2026-11-29T144827.mp3`)
| Topic | Decision |
| --- | --- |
| Asset | Served from `public/audio/seabed-drift.mp3`: the original with its trailing 3.5 s of silence cut (stream copy, no re-encode). The untouched original stays in `audio/` and is excluded from Vercel uploads. Provenance is in `assets/manifest.json`. **Licence still to be confirmed by the owner.** |
| Toggle | "Background music" is **on by default** (changed 2026-11-30 at the user's request; see below). The dive-screen Mute covers it too. Music and the generated ambience can play together or separately. |
| Loading | Streamed with `<audio>`, never decoded whole into memory. Nothing is downloaded before the first tap or key press. The second loop voice loads only when the first crossfade starts. |
| Loop | The track fades out from about 105 s, so at 108 s a second voice starts from 0 and fades in over 4 s while the first finishes. If timers were throttled and the crossfade was missed, the track restarts on `ended`, so it never just stops. |
| Level | Gain 0.35 (about −9 dB). The track is mastered at −12.9 LUFS, so this keeps it under the effects. Needs a listening check. |
| Depth | Low-pass filter by shown zone: Surface 18 kHz → Reef 7 kHz → Twilight 3.2 kHz → Deep 1.7 kHz → Abyss 1 kHz, so it sounds more muffled deeper down. Sprint stays at the surface until results. Without Web Audio it plays at plain volume with no filter. |
| Failures | Blocked autoplay: retries on the next tap or key. Missing file or offline: stops after the load error, no retry loop, and retries when switched on again. Hidden tab: paused. |

## Music autoplay (2026-11-30, user: "let the audio auto play by itself but allow the user to toggle")
| Topic | Decision |
| --- | --- |
| Default | Background music defaults to on. Sound effects and ocean ambience stay off by default. |
| Autoplay rules | Browsers don't allow sound before the first interaction, so music starts on the player's first tap or key press anywhere (usually Begin Dive or a mode card). Before that, nothing plays and nothing downloads. |
| Choice is kept | `musicSet` records that the player switched music themselves. Saves from before this change stored `music: false` without a choice, so they now get music on. An explicit off after this change is remembered. |
| Mute visible | Because music is on, the dive-screen Mute button now shows by default. HUD spacing was tightened up to 400 px wide so it fits at 375 px. |
| Test changes | ST-U01 ("all audio off → zero audio nodes") now starts from a profile with music switched off, with the same assertions. ST-R02 (offline) allows only the music file's own failed download, and checks that music then gives up cleanly. |

## Field Guide (2026-12-02, user asked to "continue expanding the UI")
- A collection screen for the asset plan's "creatures, reward sprites" step. It has 18 entries, all reusing the existing original sprites; no new art files.
- An entry is logged once a **single completed dive, in any mode**, reaches its depth. Each entry's depth is where that sprite appears in the ocean scene. The sunken chest at 7,000 m is the reward for a perfect dive and is labelled as a game reward, not wildlife.
- Saves store `deepest` (whole 1,000 m, 0–7,000). It is never lowered, is merged across tabs with max, and is kept when practice history is cleared (the clear dialog says so). Saves made before this field are backfilled from their dailies and history.
- Facts describe the real animals in general terms. The game's depths are stylised, so a fact never claims the animal lives at its game depth.
- Results show "New in your Field Guide" only for entries that dive logged for the first time. In Sprint it appears only at results, so it reveals nothing early.
- The guide changes no scoring, Daily, streak or selection rule.
