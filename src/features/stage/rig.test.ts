import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { fadeRings, PORTAL_SPACING, ringLevel } from './rig'
import { TOP_SPEED } from './state'

const levels = (speed: number): number[] => {
  const faded = fadeRings(new Vector3(), speed)
  return Array.from({ length: 16 }, (_, i) => ringLevel(i - 8, faded))
}

describe('ringLevel', () => {
  it('shows every ring while the car stands', () => {
    expect(levels(0)).toEqual(Array.from({ length: 16 }, () => 1))
  })

  it('lets at most three lights a second pass, the limit for photosensitive viewers', () => {
    const rates = Array.from({ length: TOP_SPEED * 4 + 1 }, (_, i) => {
      const speed = i / 4
      const lit = levels(speed).filter((level) => level > 0.01).length
      return (speed * lit) / (16 * PORTAL_SPACING)
    })
    expect(Math.max(...rates)).toBeGreaterThan(1)
    expect(Math.max(...rates)).toBeLessThanOrEqual(3)
  })
})
