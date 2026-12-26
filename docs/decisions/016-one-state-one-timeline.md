# 016. One state, one timeline, plain Three.js

Date: 2026-12-25. Status: accepted.

## Decision

The whole picture is one plain object, `StageState`: about sixty numbers for the camera, the
lamps, the canopy, the tunnel and the speed. One GSAP timeline writes it, ScrollTrigger moves that
timeline, and `stage.frame(state)` draws it. React renders the page around the canvas and never
runs on a frame. Three.js is used directly, without React Three Fiber.

## Why

- **Any scroll position is one exact frame.** Scrubbing back, jumping to a scene, resizing and
  playing the film by itself all land on the same picture, and a test proves it
  (`script.test.ts`).
- **The configurator is the same picture.** It writes the same object, so the car you painted is the
  car in the film when you roll it again.
- React Three Fiber would add a second scheduler and a component per light. Nothing here mounts or
  unmounts while the film runs, so there is nothing for it to manage.

## What is not on the timeline

Only things that would look dead when the scroll stops use the clock: the tunnel passing, the air,
the charge running through the cells, the wheels, and the eased hand-over between the film and the
configurator.

## Scrolling stays native

No smooth-scroll library and no scroll-jacking. The set is `position: sticky`, the timeline follows
the scroll with 0.7 s of lag, and the page never takes the scroll away. The play button scrolls the
page, and any wheel, touch or key gives control back.

## Reduced motion

With `prefers-reduced-motion` the same timeline is shown as sixteen still frames with a short cut
between them. Nothing flies, the tunnel stands still and the play button is not offered.
