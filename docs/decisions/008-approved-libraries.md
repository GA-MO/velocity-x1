# 008. Approved libraries

Date: 2026-12-10. Status: accepted. Versions checked on npm the same day.

When this project needs one of these jobs, it uses the library below and nothing else. None of them
is installed today; add one with `.claude/skills/add-lib`. The two libraries that are installed for
the film, Three.js and GSAP, are in [ADR 012](012-dependencies.md) and
[ADR 016](016-one-state-one-timeline.md).

| Job                                  | Library                                                       | Latest on 2026-12-10      |
| ------------------------------------ | ------------------------------------------------------------- | ------------------------- |
| Primitives: dialog, popover, listbox | `@base-ui/react` 1                                            | 1.9.0                     |
| Data table                           | `@tanstack/react-table` 9                                     | 9.3.1                     |
| Date picker, Buddhist Era            | `react-day-picker` 10 + `@daypicker/buddhist`                 | 10.0.2 + 10.0.2           |
| Long lists and tables                | `@tanstack/react-virtual` 3                                   | 3.14.33                   |
| Forms                                | `@tanstack/react-form` 1, zod schemas through Standard Schema | 1.33.6                    |
| Forms, client work                   | `react-hook-form` 7 when the client wants the settled choice  | 7.93.0                    |
| Charts                               | `recharts` 3                                                  | 3.11.3                    |
| Toasts                               | Base UI Toast                                                 | in `@base-ui/react` 1.9.0 |
| Command palette                      | Base UI Autocomplete inside our `Dialog`                      | in `@base-ui/react` 1.9.0 |
| Drag and drop                        | `@atlaskit/pragmatic-drag-and-drop` 4                         | 4.0.0                     |
| Rich text                            | `@tiptap/react` 3                                             | 3.35.2                    |
| Icons                                | `lucide-react`                                                | 1.89.0                    |
| Motion beyond CSS                    | `motion`                                                      | 15.0.2                    |
| Dates as typed segments              | `react-aria-components` `DatePicker` only                     | 1.23.0                    |

## Why these and not the usual suspects

| Rejected                   | Evidence on 2026-12-10                                    | Use instead                    |
| -------------------------- | --------------------------------------------------------- | ------------------------------ |
| `axios`                    | supply-chain attack in March 2026                         | `fetch` and a zod schema       |
| `cmdk`                     | last release 1.1.1 on 2025-03-14                          | Base UI Autocomplete in Dialog |
| `sonner`                   | a second toast system next to Base UI's                   | Base UI Toast                  |
| `@dnd-kit/core`            | last release 6.3.1 on 2024-12-05                          | pragmatic-drag-and-drop        |
| `@dnd-kit/react`           | still 0.x (0.5.3)                                         | pragmatic-drag-and-drop        |
| `moment`, `lodash`         | the platform covers them (`Intl`, `Object.groupBy`)       | the platform                   |
| A date library in the base | `Intl.DateTimeFormat` formats, including `-u-ca-buddhist` | add `date-fns` with a feature  |
| A form library in the base | React 19 actions and `useActionState` cover simple forms  | add one per the table above    |

`scripts/conventions.test.ts` fails when `package.json` lists a rejected package.

## Rules for every library added

- Wrap it in one component with config props in `src/shared/ui/<Name>/`, styled with theme
  classes only, with a story for every state.
- Pin the newest version past the 7-day cooldown (ADR 010). `bun run check:latest` then covers it.
- Add a row to ADR 012 with its measured gzip size.
