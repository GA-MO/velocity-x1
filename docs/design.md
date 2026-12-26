# Design

One page, one long shot. The visitor scrolls through a film about the X1, then configures the car
and can watch the film again with it. There is no backend and no account.

Not here: the storyboard ([film.md](film.md)), why the stack was chosen
([docs/decisions](decisions/)), how to run it ([README](../README.md)) and the code rules
([AGENTS.md](../AGENTS.md)).

## Parts

```mermaid
flowchart LR
  scripts[scripts/car<br/>shapes, light bake, packing] -->|x1.glb, ground.png, flow.bin| stage
  route[routes/index<br/>choices in the URL] --> film
  film[features/film<br/>script, camera path, captions, player] -->|StageState every frame| stage[features/stage<br/>car, hall, tunnel, salt, air, post]
  film --> desk[features/configurator<br/>choices and controls]
  desk -->|paint, wheels, cabin, lamps, set| film
```

| Folder                      | Owns                                                                        |
| --------------------------- | --------------------------------------------------------------------------- |
| `src/features/stage`        | Everything drawn: meshes, materials, lights, post. Knows nothing about time |
| `src/features/film`         | Time: the timeline, the camera path, captions, scene bar, play and seek     |
| `src/features/configurator` | The options, their schema and the controls                                  |
| `src/shared/lib`            | `anatomy.ts`, the car's hard points, and `figures.ts`, the printed numbers  |
| `scripts/car`               | The car itself, built ahead of time                                         |

## State

- **`StageState`** holds the whole picture ([ADR 016](decisions/016-one-state-one-timeline.md)).
- **The URL** holds the visitor's car: `/?paint=gunmetal&wheels=split&cabin=orange&lamps=off&set=salt`.
  Defaults are left out, and an unknown value falls back to the default, so a link never breaks.
- React state is only what the page chrome needs: loading phase, current scene, playing or not,
  which option group is open.

## Flow

```mermaid
flowchart TD
  open[Open the page] --> gl{WebGL 2?}
  gl -->|no| board[Storyboard: a still for every caption]
  gl -->|yes| load[Loading: lines grow where<br/>the headlights will light up]
  load -->|failed| retry[Plain message, Try again]
  retry --> load
  load --> film[Film: scroll, play, or jump to a scene]
  film -->|end, or Make it yours| desk[Configurator]
  desk -->|Watch it in your car| film
  desk -->|scroll on| ending[End card: watch it again,<br/>change the car, copy the link]
  ending -->|Watch it again| film
  film -->|graphics context lost| retry
```

## Every screen size

Below a 0.9 aspect ratio the film uses the `tall` framing of each camera key and the stacked title.
Each key also says how many metres must stay in view (`span`), and the lens widens until they do, so
a shot planned for 16:9 never crops its subject on a narrow window. In the configurator the lens
follows the turntable instead (`roomForCar` in `desk.ts`), so the whole car fits from every side. The
car stands above the controls, or to their right when the screen is short, such as a phone on its
side (`measureRoom`).

The picture is as tall as the screen without browser bars (`lvh`), so it does not jump when they
slide away. Text and controls stay in the part that always shows (`h-glass`). A phone on its side
keeps its bars, so there the picture takes the height that is left (the `short` variant). The side
margins grow with the notch (`--spacing-gutter`).

Words and buttons do not shrink with the screen, so on a small one they take a large share of the
picture. The shot is therefore framed inside a matte: the part of the canvas that
is free above the words, below the header, and beside the controls on a phone held sideways.
`matteFor` in `room.ts` works it out, `stage.resize` takes it, and the lens, the signs, the shades
and the loading lines follow it. From a laptop up the matte is the whole picture. A squarish window
gets a wide shot with room below it, never one with its sides cut off.

Browser bars cover up to 80 pixels of a small phone, so look at a change with the bars in place: 402
by 754 with 714 showing (iPhone 17), 375 by 629 with 547 showing (iPhone SE). In DevTools, give
`.h-glass` the smaller height, then resize the window once so the film measures it. `TEXT` in
`room.ts` holds how far the captions and the controls reach up: change it with their layout.

Turning the phone or resizing the window changes how long the page is. `keepPlace` in `player.ts`
scrolls to the same share of the film, so the scene stays.

## Where it is served

A push to `main` publishes the site to GitHub Pages, under `/velocity-x1/`. `bun run dev` and
`bun run build` stay at `/`. The base is Vite's `--base`, set only by `build:pages`, and the code
reads it in two places: `filmUrl` for the files in `public/film` and `basepath` in `router.ts`.

Pages has no fallback for unknown addresses, so `build:pages` copies `index.html` to `404.html` and
a mistyped link still opens "Wrong turn".

## Speed

- The first chunk holds the page and the loading screen. Three.js, GSAP and the film load after it,
  next to the model (`shoot.ts`), so they must never be imported statically from the page.
- `rehearse.ts` draws every still once behind the loading screen, so no shader compiles and no
  texture uploads in the middle of the film. That is the last quarter of the loading bar.
- Broad light (what the hall gives to a surface, the soft layer under the lacquer) is worked out per
  vertex, sharp reflections per pixel. That needs an even mesh, see
  [ADR 015](decisions/015-car-in-code.md).
- Each part of the car has up to three levels of detail that share their vertices. `detail.ts` picks
  one by the size of a triangle on screen; the reflection in the floor uses a coarser one.
- The salt crust and the noise are textures made once at the start (`ground.ts`).
- The canvas holds 3.7 million pixels at most and changes size only with the window. Sharpness is
  the share of the picture that is drawn before it is stretched to the canvas (`post.fill`), because
  a new canvas size stalls the film for 50 to 180 ms.
- The glow is always 600 rows high, so it looks the same at every sharpness.
- `quality.ts` starts at 2.2 million pixels and counts late frames, 0.9 seconds at a time. When more
  than 8 in 100 are late twice in a row, or 25 in 100 once, it draws fewer pixels. It goes back when
  that did not help, because then the pixels were not the problem, and tries for more after a calm
  stretch. Smooth comes before sharp.
- Rendering stops when the film is scrolled out of view.

## Risks

| Risk                              | Handling                                                              |
| --------------------------------- | --------------------------------------------------------------------- |
| No WebGL 2, or it is switched off | The storyboard, with every caption                                    |
| Slow or broken download           | Progress in percent, then a plain message and Try again               |
| Slow graphics card                | Fewer pixels, never fewer scenes                                      |
| Motion sickness                   | `prefers-reduced-motion` gives stills with cuts                       |
| Someone takes the car for real    | "Fictional" in the page description, the heading and the closing text |
