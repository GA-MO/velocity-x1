---
name: add-route
description: Add a page as a TanStack Router file route. Use when asked for a new page, a new screen or a new URL.
---

# Add a page

1. Create `src/routes/<path>.tsx` (`press.tsx` serves `/press`). The router plugin regenerates
   `src/routeTree.gen.ts` while `bun run dev` runs. Never edit that file.
2. Put route-only code in `src/routes/-<name>/`. The `-` prefix keeps the router from treating it
   as a route.
3. Shape the route like `src/routes/index.tsx`. Search params use `zod/mini` with `z.catch(...)`
   fallbacks, so a bad link never crashes.
4. Link to it with `<Link to='/press'>`. Paths are typed, so a wrong one fails `typecheck`.
5. A page that loads data needs its loading, empty, error and no-access states. This project has no
   server data yet, so the first such page brings the choice of a client with it: ask first.
6. Add the page to `.claude/skills/verify/features/`, then check:
   `bun run typecheck && bun run lint && bun run test`, then `ui-check` on the new URL.
