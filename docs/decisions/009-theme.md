# 009. One theme file

Date: 2026-12-10, rewritten 2026-12-26 for this project. Status: accepted.

## Decision

The whole theme is `src/theme.css`. No JSON, no generator, no build step.

1. **Four brand colours** on `:root`: `--brand` (racing orange), `--carbon`, `--gunmetal` and
   `--paper`. A person edits these.
2. **Tokens** in `@theme inline`, computed from them: `bg-canvas`, `text-fg-muted`, `bg-accent`.
   Components use only these.
3. **A type scale of three display sizes** (`text-headline`, `text-numeral`, `text-row`), each a
   `clamp` that follows both the width and the height of the window, because a caption shares the
   screen with the car.

There is one theme. The page is a dark studio, so a light variant would be a different film.

## Why

- Tailwind's default palette, fonts, radius and shadow scales are reset to `initial`, so
  `bg-blue-500` or `rounded-lg` produce no CSS, and `scripts/conventions.test.ts` fails on them.
- The colours of the picture are not here. The car, the lamps and the sky are linear light values
  graded in `src/features/stage`, and a CSS token would suggest they can be swapped one for one.

## Contrast

Every story runs axe's checks, colour contrast included, on the solid background. Text over the live
picture sits on a scrim that the timeline brings up with the caption (`scrimHigh`, `scrimLow` in
`StageState`), because no fixed colour is readable over both a black tunnel and white salt.
