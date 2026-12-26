import { PerspectiveCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { fitLens } from './lens'

const POINT = new Vector3(0.7, 0.4, -5)

function seenThrough(half: number, shiftY: number, aspect: number) {
  const camera = new PerspectiveCamera((Math.atan(half) * 360) / Math.PI, aspect, 0.03)
  camera.projectionMatrix.elements[9] = shiftY
  return POINT.clone().project(camera)
}

describe('fitLens', () => {
  it.each([
    { top: 0.02, height: 0.87 },
    { top: 0.11, height: 0.89 },
    { top: 0, height: 1 }
  ])('puts the shot into the strip from $top that is $height high', (shown) => {
    const view = { fov: 34, shiftY: -0.2 }
    const canvas = 0.53
    const shot = seenThrough(
      Math.tan((view.fov * Math.PI) / 360),
      view.shiftY,
      canvas / shown.height
    )
    const { half, shiftY } = fitLens(view, shown)
    const screen = seenThrough(half, shiftY, canvas)
    expect(screen.x).toBeCloseTo(shot.x, 8)
    expect((1 - screen.y) / 2).toBeCloseTo(shown.top + ((1 - shot.y) / 2) * shown.height, 8)
  })
})
