---
name: motion-and-audio
description: >-
  Add underwater parallax, sprite animation, depth transitions, feedback effects and optional sound while protecting performance and accessibility.
---

# Motion And Audio

## Workflow
1. Identify the gameplay event and intended feedback before choosing an effect. Read the brief's motion section.
2. Build one small effect at a time. Keep ambient loops independent from gameplay state; use transforms and opacity rather than layout-changing properties where possible.
3. Connect the depth transition to the actual earned-depth change. Animate only during appropriate phases and never let the countdown run while a transition blocks the next question.
4. Give every motion-heavy sequence a reduced-motion equivalent with instant updates or a short fade. Decorative animation should pause when hidden; gameplay deadline must still advance.
5. Add audio only after the functional loop is stable. Sound off by default, explicit user toggle, playback initiated by user interaction. Gracefully tolerate blocked/unavailable audio. Stop loops on teardown.

## Suggested motion budget (tune after testing)
| Event | Default behavior |
| --- | --- |
| Ambient bubbles / fish | Slow, low-density, subtle loops |
| Diver idle | Tiny bob; never distract from reading |
| Correct | Short check/pearl feedback; earned depth updates immediately |
| Continue after correct | ~500–800ms visual descent |
| Incorrect / timeout | Clear text feedback; no punitive screen shake |
| Low oxygen | Numeric warning plus restrained color shift; no flashing |
| Results | Brief settle; result text immediately available |

## Performance and QA
- Prefer small reusable sprite sheets and scene layers. Preload the next likely zone; avoid loading every asset eagerly.
- Do not add expensive full-screen filters, dozens of canvas effects or background video for a simple prototype.
- Avoid per-frame React state updates for decorative motion. Clean up requestAnimationFrame, listeners, timers and audio resources.
- Test reduced motion, sound mute, tab switching, rapid Continue, and midrange mobile behavior. Use real measurements when available; never invent FPS or load-time numbers.
- Effects must enhance feedback without being necessary to understand it.
