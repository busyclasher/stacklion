---
name: pixel-ocean-ui
description: >-
  Design and implement Deep Dive screens, pixel-art ocean scenes, responsive HUDs, and visual polish. Use for landing, gameplay, results, or illustration work.
---

# Pixel Ocean Ui

## Workflow
1. Read the world, design system and screen sections of `DEEP_DIVE_PROTOTYPE.md`. Inspect existing components and assets before changing them.
2. Define a single focal point per screen. Landing: Begin Dive. Gameplay: prompt and answer control. Results: earned depth and review.
3. Build the ocean as separate background, terrain, avatar and particle layers. The scene must be visible, not merely a blue gradient behind a generic quiz card.
4. Use a reusable HUD and compact question panel with readable type, consistent tokens and a visible depth marker. Keep central content clear of decorative sprites.
5. Check the rendered screen at 320, 390, 768 and 1440px widths, including a long code question and mobile keyboard open.

## Visual rules
- Reference Krillion for game-first focus, not its assets or exact layout. Avoid generic dashboard sidebars, repeated rounded cards, excessive glow, gradients masquerading as pixel art and gratuitous glass effects.
- Use a consistent logical pixel grid; prefer integer enlargement for sprites and nearest-neighbor raster scaling. Do not pixelate body text, code or standard controls.
- Use turquoise for primary interaction, gold for rewards and restrained green/red for feedback. Maintain legible panel contrast at every depth.
- The same diver or submarine remains recognizable through all five zones. Use progressively darker palettes and distinctive environmental silhouettes, not just a color swap.
- Keep illustrations behind UI and non-interactive (`pointer-events: none` where appropriate). Use `aria-hidden` for decorative art.

## Art asset production
For each asset, record ID, purpose, logical dimensions, transparency, anchor point, animation frames and source/license in `assets/manifest.json`. Keep generated, hand-drawn and placeholder assets clearly labeled. Use original or licensed art; do not claim a placeholder is final.

Create in this order: surface scene, diver, reef, twilight, deep sea, abyss, creatures, reward sprites. Use a coherent palette across scenes. Test each sprite at the actual rendered scale. If generation is unavailable, make simple original CSS/SVG or raster placeholders that can be replaced without touching game logic.

## Review gate
- [ ] Each screen reads as an underwater indie game, not a learning admin dashboard.
- [ ] The main action is visible and obvious; all visible controls work.
- [ ] All five zones are visually distinguishable, and depth is also communicated in text.
- [ ] No clipped content, accidental horizontal scrolling, unreadable code, or overlaid art on questions.
- [ ] Compare actual browser screenshots across viewport sizes when browser tooling is available; otherwise state that visual verification is pending.
