---
name: new-component
description: Create a UI component with config props, native controls, theme tokens and a story for every state. Use when asked for a new component, a new control, or when a piece of a route gets a second user.
---

# New component

1. Look first. Run `bun run storybook` or read `src/shared/ui/*/`. If a component almost fits,
   add a prop to it only when the change is small; otherwise write a new one and leave the old one.
2. Pick the place. One route uses it: a `-folder` next to that route. Two or more:
   `src/shared/ui/<Name>/<Name>.tsx`.
3. Write the API as config props, the way `Configurator` and `Hud` do:
   - `label`, `disabled`, `required` like HTML.
   - States that cannot coexist are one union prop, as `Failure`'s `reason`.
   - Variants are a `VARIANT_CLASS` map keyed by a union.
   - Optional props are `?: T | undefined`.
   - Use the native control (`button`, `input type='radio'`, `input type='range'`) and style it.
     The first part that needs a popup, a dialog or a listbox brings Base UI with it
     ([ADR 008](../../../docs/decisions/008-approved-libraries.md)): ask first.
4. Style with the theme's utilities only (`bg-surface`, `text-fg-muted`, `clip-slant`,
   `font-display`). Never `[&...]:`.
5. Write `<Name>.stories.tsx` in CSF 4, copying the shape of `Configurator.stories.tsx`:
   `const meta = preview.meta({ component })`, then one `meta.story` per state a user can see
   (default, filled, error, disabled, long text, and loading or empty when they apply). Add a
   `play` that does what a user does (open, pick, close with Escape) and asserts what they see.
6. Check: `bun run typecheck && bun run lint && bun run test`. Then run `ui-check` on the
   stories.
