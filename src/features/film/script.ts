import { gsap } from 'gsap'
import { MOTORS } from '../../shared/lib/anatomy'
import {
  HORSEPOWER,
  RANGE_KM,
  SPRINT_METRES,
  SPRINT_SECONDS,
  SPRINT_SPEED
} from '../../shared/lib/figures'
import {
  createStageState,
  everyPortal,
  INDOORS,
  OUTDOORS,
  TOP_SPEED,
  type StageState
} from '../stage'
import { CUES } from './cues'
import { FILM_SECONDS, LAUNCH, SPRINT } from './scenes'

const lights = (levels: Partial<Pick<StageState, 'key' | 'sides' | 'rim' | 'front'>>) => levels

export function buildFilm(state: StageState) {
  Object.assign(state, createStageState())
  for (const { id, hang } of CUES) if (hang) state.signs[id] = 0
  const film = gsap.timeline({ paused: true, defaults: { ease: 'none', duration: 1 } })

  const out = 'power2.out'
  const inOut = 'power2.inOut'

  for (const { id, from, to, hang } of CUES) {
    film.to(state.scrims, { low: 1, duration: 0.8, ease: 'power1.out' }, from - 0.4)
    film.to(state.scrims, { low: 0, duration: 0.6, ease: 'power1.in' }, to - 0.4)
    if (!hang) continue
    film.to(state.signs, { [id]: 1, duration: 1.1, ease: inOut }, from)
    film.to(state.signs, { [id]: 2, duration: 0.7, ease: 'power2.in' }, to - 0.6)
  }

  Object.keys(state.portals).forEach((slot, i) => {
    const at = 1.6 + i * 0.42
    film.to(state.portals, { [slot]: 0.7, duration: 0.12, ease: 'power3.in' }, at)
    film.to(state.portals, { [slot]: 0.5, duration: 0.14 }, at + 0.12)
    film.to(state.portals, { [slot]: 1, duration: 0.6, ease: out }, at + 0.26)
  })
  film.to(state, { ...lights({ rim: 0.9 }), duration: 2, ease: out }, 2.4)
  film.to(state, { ...lights({ sides: 0.7 }), duration: 2, ease: out }, 4.2)
  film.to(state, { ...lights({ key: 0.75 }), duration: 2.4, ease: inOut }, 6)
  film.to(state, { title: 1, duration: 2.4, ease: inOut }, 6.6)
  film.to(state, { tunnel: 1, duration: 3, ease: inOut }, 11.6)
  film.to(state, { speed: TOP_SPEED, duration: 3.2, ease: 'power2.in' }, 11.4)
  film.to(state.camera, { shake: 0.5, duration: 2 }, 12.6)
  film.to(state, { tail: 1, duration: 1 }, 11)
  film.to(state.scrims, { logo: 1, duration: 0.6 }, 12)

  film.to(state, { speed: 0, duration: 3, ease: out }, 16)
  film.to(state.camera, { shake: 0, duration: 1.6 }, 16)
  film.to(state, { tunnel: 0, duration: 2, ease: inOut }, 16.6)
  film.to(state, { title: 0, duration: 0.1 }, 15.4)
  film.to(state, { ...lights({ key: 1.15, sides: 1, rim: 0.8 }), duration: 2 }, 17)
  film.to(state.portals, { ...everyPortal(0.004), duration: 1.4 }, 17.4)
  film.to(state.measures, { long: 1, duration: 2.6, ease: inOut }, 18.2)
  film.to(state.measures, { base: 1, duration: 1.8, ease: inOut }, 19)
  film.to(state.measures, { tall: 1, duration: 2.2, ease: inOut }, 19.4)
  film.to(state.measures, { tall: 0, duration: 1 }, 22.2)
  film.to(state.measures, { long: 0, base: 0, duration: 1.2 }, 22.8)
  film.to(state.portals, { ...everyPortal(0.4), duration: 1.6 }, 22.6)
  film.to(state.measures, { wide: 1, duration: 2, ease: inOut }, 23.6)
  film.to(state.measures, { wide: 0, duration: 1 }, 26.4)
  film.to(state.portals, { ...everyPortal(0.18), duration: 1.4 }, 27.2)

  film.to(state, { ...lights({ key: 1.5, sides: 1, rim: 1.6 }), duration: 2.4 }, 30.6)
  film.to(state.portals, { ...everyPortal(0.03), duration: 2.4 }, 30.8)
  film.to(state, { clay: 1, duration: 2.8, ease: 'power1.inOut' }, 30.9)
  film.to(state, { flow: 1, duration: 4.4, ease: 'power1.inOut' }, 30.6)
  film.to(state, { flap: 1, duration: 1.2, ease: 'back.out(1.6)' }, 40)
  film.to(state, { flow: 0, duration: 1.4 }, 42.2)
  film.to(state, { flap: 0, duration: 1.2 }, 43)

  film.to(state, { ...lights({ key: 0.5, sides: 0.5, rim: 0.9 }), duration: 2 }, 43)
  film.to(state, { ghost: 1, duration: 3, ease: 'power1.inOut' }, 43)
  film.to(state, { lamps: 0, tail: 0.1, duration: 1.6 }, 43.4)
  film.set(state, { clay: 0 }, 47)
  for (const [i, at] of [46, 46.7, 47.4, 48.1].entries())
    film.to(state, { roll: i + 1, duration: 0.45, ease: out }, at)
  film.to(state, { isolate: 1, duration: 2, ease: 'power1.inOut' }, 49.4)
  film.to(state, { daylight: 1, duration: 1.8, ease: 'power1.inOut' }, 50)
  film.to(state, { ...lights({ key: 1.1, sides: 0.7, front: 0.9, rim: 0.6 }), duration: 1.6 }, 50)
  film.to(state, { motor: 1, duration: 2.2, ease: inOut }, 50.8)
  film.to(state, { motor: 0, duration: 1.5, ease: inOut }, 54.6)
  film.to(state, { daylight: 0, duration: 1.5, ease: 'power1.inOut' }, 55.3)
  film.to(state, { isolate: 0, duration: 1.7, ease: 'power1.inOut' }, 55.6)
  film.to(
    state,
    { ...lights({ key: 0.9, sides: 0.9, front: 0, rim: 1.1 }), roll: 0, duration: 1.4 },
    55.8
  )

  film.to(state, { pack: 1, duration: 3.6, ease: inOut }, 57.4)
  film.to(state, { charge: 1, duration: 6, ease: 'power1.inOut' }, 60)
  film.to(state, { pack: 0, duration: 2, ease: inOut }, 67)

  film.to(state, { ghost: 0, duration: 2.4, ease: 'power1.inOut' }, 69)
  film.to(state, { lamps: 1, tail: 1, duration: 1.4 }, 69.6)
  film.to(state, { ...lights({ key: 1.3, sides: 0.8, rim: 1 }), duration: 2 }, 69)
  film.to(state.portals, { ...everyPortal(0.2), duration: 2 }, 69)
  film.to(state, { canopy: 1, duration: 2.4, ease: inOut }, 70.6)
  film.to(state, { cabin: 1, duration: 1.6 }, 71.6)
  film.to(state, { canopy: 0, duration: 1.5, ease: inOut }, 74.4)
  film.to(state, { screens: 1, duration: 1.4, ease: out }, 75.8)
  film.to(state.portals, { ...everyPortal(0), duration: 1.4 }, 74.4)
  Object.keys(state.portals).forEach((slot, i) => {
    film.to(state.portals, { [slot]: 1, duration: 0.25, ease: out }, 76.4 + i * 0.14)
  })
  film.to(state, { tunnel: 1, duration: 1.2, ease: inOut }, 78)
  film.to(state.clock, { shown: 1, duration: 0.6 }, 78.2)
  film.set(state.clock, { ahead: SPRINT_METRES }, 77)

  film.to(state, { speed: SPRINT_SPEED, duration: SPRINT }, LAUNCH)
  film.to(state, { pace: 1, duration: SPRINT }, LAUNCH)
  film.to(state.clock, { value: SPRINT_SECONDS, duration: SPRINT }, LAUNCH)
  film.to(state.clock, { ahead: 0, duration: SPRINT, ease: 'power1.in' }, LAUNCH)
  film.to(state.camera, { shake: 0.35, duration: SPRINT }, LAUNCH)
  film.set(state.clock, { shown: 0, ahead: 10 }, LAUNCH + SPRINT)
  film.to(state, { speed: TOP_SPEED, duration: 6, ease: 'power1.in' }, LAUNCH + SPRINT)
  film.to(state.clock, { shown: 1, duration: 0.7 }, 84)
  film.to(state.clock, { shown: 0, duration: 0.5 }, 89.6)
  film.to(state.camera, { shake: 1, duration: 3 }, 91)
  film.to(state.power, { shown: 1, duration: 0.5 }, 93.4)
  for (const count of MOTORS.keys())
    film.to(
      state.power,
      { value: (HORSEPOWER / MOTORS.length) * (count + 1), duration: 0.45, ease: inOut },
      93.52 + count * 0.62
    )
  film.to(state.power, { shown: 0, duration: 0.6 }, 98)
  film.to(state, { ...lights({ front: 0.8 }), duration: 1.4 }, 93)
  film.to(state, { ember: 0.5, duration: 1.4, ease: inOut }, 83.4)
  film.to(state, { ember: 1, duration: 1.6, ease: inOut }, 91.8)
  film.to(state, { ember: 0, duration: 1, ease: inOut }, 100)

  film.fromTo(state, { exit: 90 }, { exit: OUTDOORS, duration: 3.2, immediateRender: false }, 98.2)
  film.to(state, { speed: 34, duration: 4.6, ease: inOut }, 96.8)
  film.to(state.camera, { shake: 0.15, duration: 2 }, 99.4)
  film.to(
    state,
    { ...lights({ key: 0, sides: 0, front: 0, rim: 0 }), cabin: 0.2, duration: 1.2 },
    98.8
  )
  film.to(state.range, { shown: 1, duration: 0.8 }, 100.8)
  film.to(state.range, { value: RANGE_KM, duration: 2.6, ease: 'sine.inOut' }, 100.5)
  film.to(state.range, { shown: 0, duration: 0.8 }, 105)

  film.to(state, { night: 1, duration: 1.3, ease: 'power1.inOut' }, 105.2)
  film.to(state, { speed: 0, duration: 1.4, ease: out }, 105)
  film.to(state.camera, { shake: 0, duration: 1 }, 105)
  film.set(
    state,
    { tunnel: 0, cabin: 0, pace: 0, ...lights({ front: 0.5, key: 1, sides: 0.9, rim: 0.8 }) },
    106.6
  )
  film.set(state.portals, everyPortal(0.4), 106.6)
  film.to(state, { night: 0, duration: 1.8, ease: 'power1.inOut' }, 106.9)
  film.set(state, { exit: INDOORS }, 106.6)
  film.to({}, { duration: 0.01 }, FILM_SECONDS - 0.01)
  return film.progress(1).progress(0)
}
