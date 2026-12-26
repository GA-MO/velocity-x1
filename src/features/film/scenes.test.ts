import { describe, expect, it } from 'vitest'
import { CUES } from './cues'
import { FILM_SECONDS, landingOf, sceneAt, SCENES } from './scenes'

describe('sceneAt', () => {
  it.each([
    [-5, 'opening'],
    [0, 'opening'],
    [16.99, 'opening'],
    [17, 'exterior'],
    [82, 'performance'],
    [FILM_SECONDS, 'configurator'],
    [9999, 'configurator'],
    [Number.NaN, 'opening']
  ])('puts %s s in %s', (time, id) => {
    expect(sceneAt(time).id).toBe(id)
  })
})

describe('landingOf', () => {
  it('starts at the first frame and ends at the last', () => {
    expect(landingOf(SCENES[0])).toBe(0)
    expect(landingOf(SCENES[7])).toBe(FILM_SECONDS)
  })

  it.each(SCENES.slice(1, -1).map((scene) => [scene.name, scene] as const))(
    'lands in %s while a caption stands still',
    (_, scene) => {
      const time = landingOf(scene)
      expect(sceneAt(time)).toBe(scene)
      expect(
        CUES.filter(({ from, to }) => time >= from + 0.9 && time <= to - 0.6).map((c) => c.scene)
      ).toEqual([scene.id])
    }
  )
})

describe('captions', () => {
  it.each(CUES.map((cue) => [cue.title ?? cue.body, cue] as const))(
    'shows "%s" inside its own scene, long enough to read',
    (_, cue) => {
      const index = SCENES.findIndex(({ id }) => id === cue.scene)
      expect(cue.from).toBeGreaterThanOrEqual(SCENES[index]?.from ?? Infinity)
      expect(cue.to).toBeLessThanOrEqual(SCENES[index + 1]?.from ?? FILM_SECONDS)
      expect(cue.to - cue.from).toBeGreaterThanOrEqual(2)
    }
  )

  it('never shows two at once', () => {
    const inOrder = CUES.toSorted((a, b) => a.from - b.from)
    for (const [i, cue] of inOrder.entries())
      expect(cue.to).toBeLessThanOrEqual(inOrder[i + 1]?.from ?? FILM_SECONDS)
  })
})
