# The film

One page: a film told by the scroll bar, and a configurator at its end.

## Sub-features

- `film-opening` starts with only the lamps lit, then the hall lights strike and the name appears.
- `film-scenes` are the seven numbered scenes in the bar at the bottom. Each number is a button.
- `film-play` rolls the film by itself. A wheel, touch or key stops it.
- `desk` is the configurator: paint, wheels, cabin, lamps, studio or salt flat, and the turntable.
- `desk-link` keeps the car in the URL.
- `storyboard` replaces the film without WebGL 2.

## Driving it with bun run verify

- **Opening.** The loading text is gone and "Scroll to roll" shows.

  ```sh
  bun run verify shot / --wait "Scroll to roll"
  ```

- **A scene.** Click its button. The film cuts there in about half a second.

  ```sh
  bun run verify shot / --wait "Scroll to roll" --click "Battery" --current "Battery"
  ```

- **The configurator from a link.** The desk opens with that car.

  ```sh
  bun run verify shot "/?paint=white&wheels=disc&cabin=suede&set=salt" --wait "Scroll to roll" --click "Your cut" --wait "Watch it in your car"
  ```

- **A broken link.** Unknown values fall back to the default car and nothing crashes.

  ```sh
  bun run verify shot "/?paint=chrome&wheels=7" --wait "Scroll to roll"
  ```

## Gotchas

- The radio buttons are the swatches. Click them by name with your own browser tool; the visible
  picture is not the control.
- Captions and the configurator's labels are in the page from the start and only faded or wiped into
  view, so `--wait` with their text proves nothing. For a scene use `--current` with its button's
  name. For the configurator wait for "Watch it in your car", which exists only there.
- Drag, the turntable slider, reduced motion and frame rate need your own browser tool.
- A frame rate measured while something else uses the machine says nothing.
