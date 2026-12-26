import { describe, expect, it } from 'vitest'
import { SPRINT_METRES, SPRINT_SECONDS, SPRINT_SPEED } from '../../shared/lib/figures'
import { createStageState, TOP_SPEED, type StageState } from '../stage'
import { CUES } from './cues'
import { createPath, pointCamera } from './path'
import { FILM_SECONDS, LAUNCH, PLAY_RATE, SPRINT } from './scenes'
import { buildFilm } from './script'
import { aimCamera } from './shots'

const picture = (state: StageState): string =>
  JSON.stringify(state, (key, value: unknown) => (key === '_gsap' ? undefined : value))

describe('pointCamera', () => {
  const shot = createPath([{ at: 0, away: 6, fov: 30, span: 2 }], false)(0)

  it.each([0.46, 0.6, 0.89, 1, 1.33, 1.78, 2.4])('keeps the subject in frame at %s:1', (aspect) => {
    const { camera } = createStageState()
    pointCamera(camera, shot, aspect)
    const reach = Math.tan((camera.fov * Math.PI) / 360) * shot.away * aspect
    expect(reach).toBeGreaterThanOrEqual(shot.span - 1e-9)
  })

  it('stays above the floor', () => {
    const { camera } = createStageState()
    pointCamera(camera, { ...shot, rise: -40 }, 1.78)
    expect(camera.y).toBeGreaterThan(0)
  })
})

describe('aimCamera', () => {
  it.each([0.46, 1, 1.78, 2.4])('never jumps or dives under the floor at %s:1', (aspect) => {
    const { camera } = createStageState()
    const places = Array.from({ length: FILM_SECONDS * 20 }, (_, i) => {
      aimCamera(camera, i / 20, aspect)
      const { x, y, z } = camera
      return { x, y, z }
    })
    const steps = places
      .slice(1)
      .map(({ x, y, z }, i) =>
        Math.hypot(x - (places[i]?.x ?? 0), y - (places[i]?.y ?? 0), z - (places[i]?.z ?? 0))
      )
    expect(Math.min(...places.map(({ y }) => y))).toBeGreaterThan(0)
    expect(Math.max(...steps)).toBeLessThan(1)
  })
})

describe('buildFilm', () => {
  it('draws the same frame however the scroll got there', () => {
    const straight = createStageState()
    buildFilm(straight).time(60)
    const wandering = createStageState()
    const film = buildFilm(wandering)
    for (const time of [112, 3, 97, 41, 60]) film.time(time)
    expect(picture(wandering)).toBe(picture(straight))
  })

  it('opens in the dark with only the lamps to come', () => {
    const state = createStageState()
    buildFilm(state).time(0)
    expect(picture(state)).toContain(picture(createStageState()).match(/"portals":{.*?}/)?.[0])
    expect(state).toMatchObject({ key: 0, sides: 0, rim: 0, title: 0, speed: 0 })
    expect(state.lamps).toBeGreaterThan(0)
  })

  it('never outruns the speed the tunnel lights are safe for', () => {
    const state = createStageState()
    const film = buildFilm(state)
    const speeds = Array.from({ length: FILM_SECONDS * 10 }, (_, i) => {
      film.time(i / 10)
      return state.speed
    })
    expect(Math.max(...speeds)).toBeLessThanOrEqual(TOP_SPEED)
  })

  it('drives the sprint it writes about: 2.1 s, 100 km/h and the metres in the caption', () => {
    const state = createStageState()
    const film = buildFilm(state)
    const steps = 420
    let road = 0
    let last = 0
    for (let i = 1; i < steps; i++) {
      film.time(LAUNCH + (SPRINT * i) / steps)
      road += (((last + state.speed) / 2) * SPRINT) / PLAY_RATE / steps
      last = state.speed
      expect(state.clock.ahead).toBeCloseTo(SPRINT_METRES - road, 2)
    }
    film.time(LAUNCH + SPRINT)
    road += (((last + state.speed) / 2) * SPRINT) / PLAY_RATE / steps
    expect(SPRINT / PLAY_RATE).toBeCloseTo(SPRINT_SECONDS)
    expect(state.speed).toBeCloseTo(SPRINT_SPEED)
    expect(state.clock.value).toBeCloseTo(SPRINT_SECONDS)
    expect(road).toBeCloseTo(SPRINT_METRES, 2)
  })

  it.each(CUES.filter(({ hang }) => hang).map(({ id, from, to }) => ({ id, from, to })))(
    'has the sign "$id" in the set only while its caption runs',
    ({ id, from, to }) => {
      const state = createStageState()
      const film = buildFilm(state)
      const isHidden = (time: number) => {
        film.time(time)
        return (state.signs[id] ?? 0) % 2 === 0
      }
      expect(isHidden(from)).toBe(true)
      expect(isHidden((from + to) / 2)).toBe(false)
      expect(isHidden(to + 0.1)).toBe(true)
    }
  )
})
