import { describe, expect, it } from 'vitest'
import { createQuality } from './quality'

const REFRESH = 1000 / 60

interface Show {
  seconds: number
  cost: (ratio: number, time: number) => number
  start?: number
  queue?: number
  refresh?: number
}

function roll({ seconds, cost, start = 2, queue = 2, refresh = REFRESH }: Show) {
  const quality = createQuality(start, 2)
  const seen: { ratio: number; time: number; isLate: boolean }[] = []
  let ratio = start
  let drawn = 0
  let time = 0
  while (time < seconds * 1000) {
    drawn = Math.max(drawn, time - queue * refresh) + cost(ratio, time / 1000)
    const next = Math.max(time + refresh, Math.ceil(drawn / refresh - 1e-6) * refresh)
    const frame = next - time
    time = next
    seen.push({ ratio, time: time / 1000, isLate: frame > refresh * 1.5 })
    ratio = quality(frame)
  }
  const share = (test: (frame: (typeof seen)[number]) => boolean) =>
    seen.filter(test).length / seen.length
  return { seen, share, last: ratio, ratios: new Set(seen.map((frame) => frame.ratio)) }
}

const weakCard = (ratio: number) => 3 + ratio * ratio * 12
const heavyScene = (ratio: number, time: number) =>
  5 + ratio * ratio * (time > 5 && time < 8 ? 6 : 2)

describe('createQuality', () => {
  it('leaves a quick machine alone', () => {
    expect(roll({ seconds: 60, cost: () => 9 }).ratios).toEqual(new Set([2]))
  })

  it('sharpens the picture when a careful start turns out to be easy', () => {
    expect(roll({ seconds: 20, cost: () => 9, start: 1.4 }).last).toBe(2)
  })

  it.each([
    ['queues its frames', 2],
    ['draws one frame at a time', 0]
  ])('shrinks the picture until a weak card that %s keeps up', (_, queue) => {
    const { last, share } = roll({ seconds: 120, cost: weakCard, queue })
    expect(share(({ isLate }) => isLate)).toBeLessThan(0.08)
    expect(last).toBeLessThan(1.15)
    expect(last).toBeGreaterThan(0.85)
  })

  it('keeps the full picture when shrinking it does not help', () => {
    const { share } = roll({ seconds: 120, cost: () => 33 })
    expect(share(({ ratio }) => ratio === 2)).toBeGreaterThan(0.85)
  })

  it.each([30, 48])('leaves a %i Hz screen sharp once it knows the pace', (hertz) => {
    const { seen } = roll({ seconds: 60, cost: () => 9, refresh: 1000 / hertz })
    expect(seen.filter(({ ratio, time }) => time > 12 && ratio < 2)).toEqual([])
  })

  it('recovers after a slow spell', () => {
    const { last, ratios } = roll({
      seconds: 60,
      cost: (ratio, time) => (time < 15 ? ratio * 14 : 9)
    })
    expect(Math.min(...ratios)).toBeLessThan(1.5)
    expect(last).toBe(2)
  })

  it('does not stay soft after a short heavy scene', () => {
    const { seen, last } = roll({ seconds: 30, cost: heavyScene })
    const soft = seen.filter(({ ratio }) => ratio < 1.4)
    expect(soft.length).toBeLessThan(120)
    expect(last).toBe(2)
  })

  it('takes the sharpness back when another program caused the slow spell', () => {
    const { seen, last } = roll({
      seconds: 20,
      cost: (_, time) => (time > 5 && time < 6 ? 90 : 9)
    })
    const soft = seen.filter(({ ratio }) => ratio < 2)
    expect((soft.at(-1)?.time ?? 0) - (soft[0]?.time ?? 0)).toBeLessThan(2)
    expect(last).toBe(2)
  })

  it('ignores a long hitch now and then', () => {
    let frames = 0
    const cost = () => (++frames % 60 === 0 ? 300 : 9)
    expect(roll({ seconds: 30, cost }).ratios).toEqual(new Set([2]))
  })

  it('never goes below the floor', () => {
    const { ratios } = roll({ seconds: 120, cost: (ratio) => 40 + ratio * 200 })
    expect(Math.min(...ratios)).toBeGreaterThanOrEqual(0.6)
  })
})
