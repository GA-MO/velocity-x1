# Velocity X1

**[Watch it at ga-mo.github.io/velocity-x1](https://ga-mo.github.io/velocity-x1/)**

A product film for an electric hypercar that does not exist. You scroll, the camera moves: the car
appears out of the dark, comes apart, drives down a tunnel and out onto a salt flat, and then it
is yours to paint. The car, the light, the air and the numbers standing in the room are drawn live
with WebGL. There is no video and no bought 3D model.

Built with React 19, Three.js, GSAP ScrollTrigger, TanStack Router, Tailwind CSS 4 and Vite 8.

## Run it

Requires Bun 1.4.5 (1.4.4 also works), Node 22.12 or later, and Google Chrome for the story tests.

```sh
bun install
bun run dev
```

| Script                 | What it does                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------- |
| `bun run dev`          | Dev server on port 5173 (`--port 4000` for another)                                |
| `bun run build`        | Typecheck, then a production build in `dist/`                                      |
| `bun run build:pages`  | The same build for GitHub Pages, served under `/velocity-x1/`                      |
| `bun run preview`      | Serve `dist/`                                                                      |
| `bun run car`          | Rebuild the car: `public/film/x1.glb` and `ground.png`. Takes minutes, see below   |
| `bun run air`          | Trace the air around it again: `public/film/flow.bin`. About 10 seconds            |
| `bun run photos`       | Shoot the stills, the swatches and the share picture again from the current film   |
| `bun run typecheck`    | `tsc -b` with TypeScript 7                                                         |
| `bun run lint`         | oxlint with type-aware rules, then `prettier --check`                              |
| `bun run test`         | Unit tests and convention checks in Node, every story as a test in headless Chrome |
| `bun run storybook`    | Storybook on port 6006                                                             |
| `bun run verify <cmd>` | `start`, `shot <path>`, `doctor`, `stop`: screenshots of the running page          |
| `bun run test:smoke`   | Clean copy in a temp folder: install, every check, build, serve                    |
| `bun run check:latest` | Fails when a dependency is behind its latest major; `--write` refreshes the table  |

## Publish

Push to `main`. [The workflow](.github/workflows/pages.yml) runs the type check, lint and unit tests,
builds the site and puts it on <https://ga-mo.github.io/velocity-x1/>. A failed check leaves the live
site as it was. To publish again without a push, open Actions, Publish to GitHub Pages, Run workflow.

The site lives under `/velocity-x1/`, not at the root. To see that build before you push:

```sh
bun run build:pages
bun run preview --base /velocity-x1/
```

- The story tests need Google Chrome and a graphics card, so run `bun run test` yourself first.
- If the address changes, change it in `build:pages` in `package.json`, in `og:image` in `index.html`
  (chat apps ignore a relative one) and in this file.
- For another host, `bun run build` writes the same site for the root of a domain to `dist/`, about
  7 MB. Files in `/assets/` can be cached forever. Files in `/film/` keep their names when the car
  changes, so let browsers ask again.

## Change something

| You want to change                  | Go to                                                                          |
| ----------------------------------- | ------------------------------------------------------------------------------ |
| What a caption says, and when       | `src/features/film/cues.ts`                                                    |
| Where the camera is at any second   | `KEYS` in `src/features/film/shots.ts`, with a `tall` framing for phones       |
| What moves, lights up or opens when | `buildFilm` in `src/features/film/script.ts`                                   |
| The first frame                     | `OPENING` in `src/features/film/opening.ts`. The loading lines follow it       |
| The length of the scroll            | `PACE` in `src/features/film/scenes.ts`, in screen heights per hundred seconds |
| Paints, wheels, cabins              | `src/features/configurator/choices.ts`                                         |
| Colours and type of the page        | `src/theme.css`                                                                |
| The shape of the car                | `scripts/car/`, then `bun run car`                                             |

The four brand colours are the first four lines of `src/theme.css`. The picture itself is lit and
graded in `src/features/stage`.

## The car

`scripts/car/` describes the body as distance fields and lofted sections, meshes them, bakes how
much sky each point can see, simplifies the result and packs it into one file. `bun run car` runs
the whole thing on every core but three; `bun run car --draft` is a coarse version for trying a
shape. Then run `bun run air`, because the air follows the body, and `bun run photos`, because the
swatches and the storyboard are pictures of the car. Commit what all three write. Why it works this way:
[ADR 015](docs/decisions/015-car-in-code.md).

## Read next

- [The film](docs/film.md): the storyboard, scene by scene, and the rules of the picture.
- [Design](docs/design.md): parts, state, flows, and what happens when something fails.
- [AGENTS.md](AGENTS.md): the short rulebook for people and AI agents.

## Supply chain

`bunfig.toml` pins every install exactly and refuses versions younger than 7 days, no package runs
an install script, and the lockfile is committed. See
[ADR 010](docs/decisions/010-supply-chain.md).

To bump: `bun run check:latest` lists what is behind, update the pins, `bun install`,
`bun run test:smoke`, then `bun run check:latest --write`. TypeScript is installed twice on
purpose ([ADR 005](docs/decisions/005-typescript-7-and-6.md)).

## Versions

Generated by `bun run check:latest --write`. Do not edit by hand.

<!-- versions:start -->

Generated by `bun run check:latest --write` on 2026-12-26.

| Package                                         | Pinned   | Latest on npm | Status                                       |
| ----------------------------------------------- | -------- | ------------- | -------------------------------------------- |
| @babel/core                                     | 8.1.7    | 8.1.9         | 8.1.9 allowed                                |
| @fontsource-variable/sofia-sans                 | 5.3.1    | 6.0.0         | newest allowed (6.0.0 is under 7 days old)   |
| @fontsource-variable/sofia-sans-extra-condensed | 5.3.1    | 6.0.0         | newest allowed (6.0.0 is under 7 days old)   |
| @rolldown/plugin-babel                          | 0.3.2    | 0.3.2         | latest                                       |
| @storybook/addon-a11y                           | 11.0.5   | 11.1.0        | 11.0.7 allowed                               |
| @storybook/addon-docs                           | 11.0.5   | 11.1.0        | 11.0.7 allowed                               |
| @storybook/addon-vitest                         | 11.0.5   | 11.1.0        | 11.0.7 allowed                               |
| @storybook/react-vite                           | 11.0.5   | 11.1.0        | 11.0.7 allowed                               |
| @tailwindcss/vite                               | 4.3.5    | 4.3.5         | latest                                       |
| @tanstack/react-router                          | 1.171.0  | 1.172.1       | newest allowed (1.172.1 is under 7 days old) |
| @tanstack/router-plugin                         | 1.170.1  | 1.170.3       | newest allowed (1.170.3 is under 7 days old) |
| @types/node                                     | 26.6.12  | 26.6.12       | latest                                       |
| @types/react                                    | 19.3.3   | 19.3.4        | 19.3.4 allowed                               |
| @types/react-dom                                | 19.3.0   | 19.3.0        | latest                                       |
| @types/three                                    | 0.187.0  | 0.188.0       | newest allowed (0.188.0 is under 7 days old) |
| @typescript/native (typescript)                 | 7.0.2    | 7.1.2         | 7.1.2 allowed                                |
| @vitejs/plugin-react                            | 6.3.1    | 6.4.0         | newest allowed (6.4.0 is under 7 days old)   |
| @vitest/browser                                 | 5.1.2    | 5.1.2         | latest                                       |
| @vitest/browser-playwright                      | 5.1.2    | 5.1.2         | latest                                       |
| babel-plugin-react-compiler                     | 1.0.0    | 1.0.0         | latest                                       |
| gsap                                            | 3.15.1   | 3.15.1        | latest                                       |
| meshoptimizer                                   | 1.3.0    | 1.3.0         | latest                                       |
| oxlint                                          | 1.97.0   | 1.99.0        | 1.98.0 allowed                               |
| oxlint-tsgolint                                 | 7.0.2009 | 7.1.2000      | 7.1.2000 allowed                             |
| playwright                                      | 1.66.0   | 1.66.1        | 1.66.1 allowed                               |
| prettier                                        | 3.10.2   | 3.10.3        | 3.10.3 allowed                               |
| prettier-plugin-tailwindcss                     | 0.8.1    | 0.8.1         | latest                                       |
| react                                           | 19.3.1   | 19.3.1        | latest                                       |
| react-dom                                       | 19.3.1   | 19.3.1        | latest                                       |
| storybook                                       | 11.0.5   | 11.1.0        | 11.0.7 allowed                               |
| tailwindcss                                     | 4.3.5    | 4.3.5         | latest                                       |
| three                                           | 0.187.0  | 0.188.0       | newest allowed (0.188.0 is under 7 days old) |
| three-mesh-bvh                                  | 0.10.1   | 0.10.1        | latest                                       |
| typescript (@typescript/typescript6)            | 6.0.2    | 6.0.2         | latest                                       |
| vite                                            | 8.4.2    | 8.4.6         | 8.4.4 allowed                                |
| vitest                                          | 5.1.2    | 5.1.2         | latest                                       |
| zod                                             | 4.6.7    | 4.6.7         | latest                                       |

<!-- versions:end -->

## Decisions

- [001. Lint with oxlint, format with Prettier](docs/decisions/001-lint-and-format.md)
- [002. TanStack Router with file routes](docs/decisions/002-router.md)
- [003. zod/mini at the data boundary](docs/decisions/003-zod-mini.md)
- [004. Story tests run in the installed Google Chrome](docs/decisions/004-browser-tests-on-installed-chrome.md)
- [005. TypeScript 7 for type checking, TypeScript 6 for tools](docs/decisions/005-typescript-7-and-6.md)
- [008. Approved libraries](docs/decisions/008-approved-libraries.md)
- [009. One theme file](docs/decisions/009-theme.md)
- [010. Supply chain: no install scripts, a 7-day cooldown, a lockfile and an audit](docs/decisions/010-supply-chain.md)
- [011. Code lives next to its route until it has a second user](docs/decisions/011-structure.md)
- [012. Every dependency and why](docs/decisions/012-dependencies.md)
- [013. House rules are enforced by tools, not by prose](docs/decisions/013-checks-are-tests.md)
- [015. The car is modelled in code](docs/decisions/015-car-in-code.md)
- [016. One state, one timeline, plain Three.js](docs/decisions/016-one-state-one-timeline.md)

Numbers 006, 007 and 014 belong to the template this project started from (server data, Base UI
and an API client). None of the three is used here.
