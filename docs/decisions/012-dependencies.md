# 012. Every dependency and why

Date: 2026-12-26. Status: accepted.

Runtime sizes are minified and gzipped for the exports this project imports (`Bun.build` with
`minify`, then gzip level 9). The page loads in two steps: 112 kB draws the loading screen, then
243 kB of film code arrives next to the car (`vite build`, `gzip -9`).

## Runtime

| Package                                           | Version | gzip     | Why                                                       |
| ------------------------------------------------- | ------- | -------- | --------------------------------------------------------- |
| `react`, `react-dom`                              | 19.3.1  | 68.8 kB  | the UI library                                            |
| `@tanstack/react-router`                          | 1.171.0 | 28.3 kB  | the visitor's car as typed search params (ADR 002)        |
| `zod` (`zod/mini`)                                | 4.6.7   | 4.9 kB   | parse the URL (ADR 003)                                   |
| `three`                                           | 0.187.0 | 165.8 kB | WebGL renderer, GLTF loader, meshopt decoder (ADR 016)    |
| `gsap` with `ScrollTrigger`                       | 3.15.1  | 45.6 kB  | the timeline and its tie to the scroll (ADR 016)          |
| `@fontsource-variable/sofia-sans-extra-condensed` | 5.3.1   | 41.0 kB  | the display face, one variable italic file, latin (woff2) |
| `@fontsource-variable/sofia-sans`                 | 5.3.1   | 40.4 kB  | the text face, one variable file, latin (woff2)           |

`three` and `gsap` are in the second step only. A static import of `features/stage` or
`player.ts` from the page would move them into the first; use `import type` for their types.

## Tooling (dev only, nothing ships)

| Package                                                                                                           | Why                                                           |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `vite`, `@vitejs/plugin-react`                                                                                    | dev server and build                                          |
| `@rolldown/plugin-babel`, `@babel/core`, `babel-plugin-react-compiler`                                            | React Compiler                                                |
| `@tanstack/router-plugin`                                                                                         | generates `routeTree.gen.ts`, splits route code               |
| `tailwindcss`, `@tailwindcss/vite`                                                                                | styling and the theme                                         |
| `meshoptimizer`                                                                                                   | simplifies, orders and compresses the car (ADR 015)           |
| `three-mesh-bvh`                                                                                                  | ray casts for the light bake (ADR 015)                        |
| `@typescript/native` (TS 7), `typescript` (TS 6)                                                                  | type checking and the compiler API (ADR 005)                  |
| `@types/react`, `@types/react-dom`, `@types/node`, `@types/three`                                                 | types                                                         |
| `oxlint`, `oxlint-tsgolint`                                                                                       | lint, type-aware (ADR 001)                                    |
| `prettier`, `prettier-plugin-tailwindcss`                                                                         | format and class order (ADR 001)                              |
| `vitest`, `@vitest/browser`, `@vitest/browser-playwright`, `playwright`                                           | unit tests, story tests in Chrome (ADR 004), `bun run photos` |
| `storybook`, `@storybook/react-vite`, `@storybook/addon-docs`, `@storybook/addon-a11y`, `@storybook/addon-vitest` | component workshop and story tests                            |
