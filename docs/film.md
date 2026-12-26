# The film

One continuous shot told by the scroll bar. The page is a set, the scroll is the dolly, the
configurator is the director's cut. Everything on screen is rendered live from one model.

## Rules of the picture

- Four LED blades meet in an X. The name, the lamps, the battery lid and the wipes all use it.
- One angle: 12 degrees off vertical, the slant of the display face. Wipes, ticks and buttons use it.
- Type that carries a fact stands in the set, so the car can drive in front of it. Type that
  explains sits on the glass, short, bottom left, never in the middle.
- White is light, orange is energy. Orange is never decoration: it marks what is moving, charged or
  chosen.
- One scene is bright: the workshop where the motor comes apart. The page's ink turns dark for it.
- Numbers come from the model. The dimension lines measure the mesh, the cell count is the number of
  cells drawn, the horsepower is four motors of 300. The rest are in `shared/lib/figures.ts`.
- Nothing flashes more than three times a second, the limit for photosensitive viewers (WCAG 2.3.1).
  The hall has a ring of light every 4 metres, and at 74 m/s that is 18 a second. So the rings go
  out by rank as the car gets faster, and their light moves into the long lines on the walls and the
  ceiling (`ringLevel` in `rig.ts`). `rig.test.ts` counts the rings that are left at every speed.

## Shot list

| Scene           | What happens                                                                                                                                                                                                                                            | Camera                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 00 Opening      | Only the X in the dark. Tubes strike from the back wall forward, the silhouette appears, the name lights up on the back wall, the hall starts to move and becomes the tunnel.                                                                           | Long lens, low, then around the front bumper                    |
| 01 Exterior     | The headline stands behind the car. Dimension lines draw on it: length, wheelbase, height, width. The tail carries the same X.                                                                                                                          | Side profile, up to a diagonal top view, down behind the tail   |
| 02 Aerodynamics | Air is traced from the body itself, white where it is slow and orange where it is fast. The flap stands up and the flow over the wing changes.                                                                                                          | Rides the flow over the roof                                    |
| 03 Powertrain   | The body turns to glass from nose to tail. A dive through it into the white workshop, where a rear motor comes apart.                                                                                                                                   | Three quarter, then close on the motor                          |
| 04 Battery      | The pack opens in layers around the seat. A charge front runs through 1,440 cells.                                                                                                                                                                      | Low flight over the cells                                       |
| 05 Cockpit      | The canopy tips forward, the screens boot, the tunnel starts beyond the nose.                                                                                                                                                                           | From above, down into the driver's eye                          |
| 06 Performance  | The sprint from the seat, in real time when the film plays: the clock stands on the road ahead and stops at 2.1. The white tubes go out, the orange ones stay, and four motors come in one by one up to 1,200. Out of the tunnel onto the salt for 680. | From the seat, out through the roof, then chase, front and wide |
| 07 Your cut     | The same car, now yours. Your choices stay when the film is played again.                                                                                                                                                                               | Drag                                                            |
| The end         | The lights go down on your car and the headlights stay. Watch it again, or copy a link to it.                                                                                                                                                           | Front, low                                                      |

A jump to a scene lands on the still that tells it, with its caption, never on the way in
(`landingOf` in `scenes.ts`). Reduced motion shows the same stills.

## State

One `StageState` object holds the whole picture. The GSAP timeline is the only writer while the film
runs, so any scroll position always draws the same frame. Only things that would look dead when the
scroll stops use the clock: the tunnel, the air, the charge pulse, the wheels.
