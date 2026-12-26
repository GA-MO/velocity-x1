import { describe, expect, it } from 'vitest'
import { createPath } from './path'

const keys = [
  { at: 0, turn: 0, away: 6 },
  { at: 2, turn: 90, tall: { turn: 30 } },
  { at: 5, turn: 90, away: 3 },
  { at: 6, turn: 40 }
]

describe('createPath', () => {
  it('passes through every key', () => {
    const path = createPath(keys, false)
    expect(path(0)).toMatchObject({ turn: 0, away: 6 })
    expect(path(2)).toMatchObject({ turn: 90, away: 6 })
    expect(path(5)).toMatchObject({ turn: 90, away: 3 })
    expect(path(6)).toMatchObject({ turn: 40, away: 3 })
  })

  it('holds the first and last key outside the film', () => {
    const path = createPath(keys, false)
    expect(path(-3)).toEqual(path(0))
    expect(path(60)).toEqual(path(6))
  })

  it('never swings past a key on the way there', () => {
    const path = createPath(keys, false)
    for (let time = 0; time <= 5; time += 0.05) {
      const { turn, away } = path(time)
      expect(turn).toBeGreaterThanOrEqual(-1e-9)
      expect(turn).toBeLessThanOrEqual(90 + 1e-9)
      expect(away).toBeGreaterThanOrEqual(3 - 1e-9)
      expect(away).toBeLessThanOrEqual(6 + 1e-9)
    }
  })

  it('swaps in the portrait framing on a tall screen only', () => {
    expect(createPath(keys, true)(2).turn).toBe(30)
    expect(createPath(keys, false)(2).turn).toBe(90)
  })
})
