# Verification map

Every page of the app, how a user reaches it, and how to prove each state. When a route or a scene
is added, renamed or removed, change its file here in the same commit.

## Baseline

- Start with `bun run verify start`. There is no backend and no sample data.
- The film needs WebGL 2. Headless Chrome on a machine without a graphics card shows the
  storyboard instead, which is itself a state to check.
- A path that is not a route shows "Wrong turn" and a "Back to the X1" link:
  `bun run verify shot /missing --wait "Wrong turn"`.

## Pages

- [The film](film.md) at `/` covers loading, the seven scenes, the configurator, the storyboard and
  the failure messages.
