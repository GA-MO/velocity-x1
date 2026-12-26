# AGENTS.md

A one-page product film for a fictional electric hypercar, drawn live with Three.js and driven by the
scroll bar. Read [docs/film.md](docs/film.md) before touching what is on screen and
[docs/design.md](docs/design.md) before touching how it works.

Rules a tool can check are not written here. The tools fail the build instead: `tsconfig`
(strict), `oxlint` (no `any`, no `as`, no `!`, floating promises, React Compiler rules) and
`scripts/conventions.test.ts` (no comments, no arbitrary or unknown Tailwind classes, import
boundaries, banned packages). [ADR 013](docs/decisions/013-checks-are-tests.md) lists every check.
When you catch yourself writing the same rule twice, add a check instead.

## Commands

```sh
bun run dev             # app on :5173, another port with: bun run dev --port 4102
bun run storybook       # components on :6006
bun run typecheck       # tsc 7
bun run lint            # oxlint --type-aware + prettier --check
bun run test            # unit tests + every story in Chrome (a11y, contrast, play)
bun run test:smoke      # clean copy: install, every check, build, preview, compiler output
bun run build:pages     # build for GitHub Pages, under /velocity-x1/
bun run car             # rebuild the car, minutes on every core; --draft for a coarse one
bun run air             # trace the air lines again after a change to the body
bun run photos          # shoot stills, swatches and og.jpg again after a visible change
bun run verify start    # serve the app for a check; then verify shot <path>, verify stop
bun run check:latest    # fails when a dependency is behind its latest major
bun run audit           # known vulnerabilities in the lockfile
```

Before saying a change is done, run `typecheck`, `lint` and `test`. All three must be clean.

## Map

```
src/
  routes/                 TanStack Router file routes; index.tsx is the page
  features/film/          time: script.ts (timeline), shots.ts (camera), cues.ts (words), player.ts
  features/stage/         everything drawn: car, hall, salt, airflow, drivetrain, shaders, post
  features/configurator/  the options, their URL schema and the controls
  shared/ui/Mark/         the X of four blades
  shared/lib/             anatomy.ts (the car's hard points), figures.ts, helpers with a second user
  theme.css               the four brand colours and the type scale
  styles.css              Tailwind import and the few custom utilities
public/film/              the built car, its ground shadow, the air lines, swatches, stills
scripts/car/              builds public/film/x1.glb
scripts/darkroom/         shoots the stills, the swatches and public/og.jpg
scripts/                  checks run by Bun and Vitest
.github/workflows/        pages.yml publishes main to GitHub Pages
docs/film.md              storyboard and the rules of the picture
docs/design.md            parts, state, flows, failure handling
docs/decisions/           one ADR per choice, with evidence
.claude/skills/           recipes for recurring tasks
```

- `src/routeTree.gen.ts`, `bun.lock` and the files in `public/film/` are generated. Never edit
  them by hand.
- A change to a flow, part or boundary updates `docs/design.md`, and a change to a scene updates
  `docs/film.md`, in the same commit.

## The picture

- `StageState` is the only way to change what is drawn. The timeline writes it, `stage.frame` reads
  it, and nothing else holds picture state ([ADR 016](docs/decisions/016-one-state-one-timeline.md)).
- A tween that depends on the previous one ending is a bug: a scrub can arrive from either side.
- Numbers on screen come from the model or from one constant. Change the car and they follow.
- Every camera key needs a look at 16:9 and at 9:19. Add a `tall` framing when the wide one crops.
- Nothing flashes more than three times a second, and `prefers-reduced-motion` gets stills.
- Shaders live as strings in `features/stage`. Write `1.0 - smoothstep(a, b, x)`, never
  `smoothstep(b, a, x)`: reversed edges are undefined in GLSL and break on some cards.

## Components

- One component configured by props. Variants are maps from a union key to classes
  (`VARIANT_CLASS[variant]`). States that cannot coexist are one discriminated union prop.
- Style with the theme's classes only. Need a value the theme lacks? Add a token to
  `src/theme.css` ([ADR 009](docs/decisions/009-theme.md)).
- Every component ships a story per state a user can see and a `play` test for behaviour.
- Named exports. Props interface `<Component>Props`.
- Text that changes every frame is written by the player into `data-live` slots, never through
  React state.

## Data

- The URL is the only thing that persists. Search params go through `choiceSchema`
  (`zod/mini`, `z.catch` fallbacks), so a bad link never crashes.
- Show failures as a plain sentence and a retry, never a status code, stack or raw JSON.

## Never

1. Install a dependency without asking. Pin it exact, past the 7-day cooldown
   ([ADR 010](docs/decisions/010-supply-chain.md)), and add its row with a measured gzip size to
   [ADR 012](docs/decisions/012-dependencies.md).
2. Add Dockerfiles, CI pipelines, `.env` files or deployment config unasked.
3. Add a package to `trustedDependencies`. Install scripts stay off.
4. Pin, snap or smooth the scroll. The visitor's scroll bar is the dolly.
5. Use orange as decoration. It marks what is moving, charged or chosen.
6. Present the car, its figures or its maker as real.
7. `git push` unless the user asks.
8. Call a visual change done without looking at it: `ui-check` at 375, 768 and 1280.
