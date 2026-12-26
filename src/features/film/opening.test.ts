import { PerspectiveCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { headlights } from '../../../scripts/car/trim'
import { createStageState } from '../stage'
import { BLADES, headlightsOnScreen } from './opening'
import { aimCamera } from './shots'

describe('headlightsOnScreen', () => {
  it('starts and ends its lines on the lamps of the car', () => {
    const { positions } = headlights()
    const gapTo = ([x, y, z]: readonly [number, number, number]) => {
      let nearest = Infinity
      for (let i = 0; i < positions.length; i += 3)
        nearest = Math.min(
          nearest,
          Math.hypot(
            (positions[i] ?? 0) - x,
            (positions[i + 1] ?? 0) - y,
            (positions[i + 2] ?? 0) - z
          )
        )
      return nearest
    }
    for (const { inner, outer } of BLADES) {
      expect(gapTo(inner)).toBeLessThan(0.02)
      expect(gapTo(outer)).toBeLessThan(0.02)
    }
  })

  it.each([0.46, 0.75, 1, 1.6, 2.4])('sees them where the film does at %s:1', (aspect) => {
    const { camera: seenBy } = createStageState()
    aimCamera(seenBy, 0, aspect)
    const { x, y, z, tx, ty, tz, fov } = seenBy
    const camera = new PerspectiveCamera(fov, aspect)
    camera.position.set(x, y, z)
    camera.lookAt(tx, ty, tz)
    camera.updateMatrixWorld()
    for (const [i, { from, to }] of headlightsOnScreen(aspect).entries()) {
      const blade = BLADES[i]
      if (!blade) throw new Error('a line without a lamp')
      for (const [point, seen] of [
        [blade.inner, from],
        [blade.outer, to]
      ] as const) {
        const { x: across, y: up } = new Vector3(...point).project(camera)
        expect(seen.x).toBeCloseTo(50 + across * 50, 5)
        expect(seen.y).toBeCloseTo(50 - up * 50, 5)
      }
    }
  })
})
