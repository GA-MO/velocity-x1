# 011. Code lives next to its route until it has a second user

Date: 2026-12-10. Status: accepted.

## Decision

```
src/routes/<route>.tsx         the page, its states and its route config
src/routes/-<route>/           code only that route uses (schema, query, pure logic, tests)
src/features/<name>/           a feature used by several routes; others import its index.ts only
src/shared/ui/<Name>/          components with a second user, each with stories
src/shared/lib/                framework-free helpers with a second user
```

Code starts in `src/routes/-<route>/`. It moves to `src/features/<name>/` when a second route
needs the feature, and to `src/shared/` when it is generic (no product words in it).

This project has one route, and its three parts are features from the start: `stage` draws, `film`
keeps time, `configurator` holds the choices. Each is used by another through its `index.ts`.

## Enforced, not described

`scripts/conventions.test.ts` resolves every relative import in `src` and fails when:

- `src/shared` imports from `src/routes` or `src/features` (shared code knows no product);
- `src/features` imports from `src/routes`;
- a file imports another feature's internals instead of `src/features/<name>` or its `index`.

oxlint's `no-restricted-imports` matches import strings, not resolved paths, so it cannot tell
`../billing/Invoice` inside `features/projects` from the same string elsewhere. The test can.

## Routing

TanStack Router file routes with `autoCodeSplitting` (ADR 002). The `-` prefix keeps a folder out
of the route tree.
