const WINDOW = 900
const SETTLE = 8
const LATE = 21
const ENDING = 12
const SOME = 0.08
const MANY = 0.25
const HELPED = 0.95
const NOT_OURS = 0.75
const CLIMB = 1.12
const DROP = 0.75
const FLOOR = 0.6
const PATIENCE = 1.25
const FIRST_WAIT = 3
const LONGEST_WAIT = 96
const PIXELS_TO_START = 2.2e6

export const sharpestRatio = (): number => Math.min(window.devicePixelRatio, 2)

export const startingRatio = (width: number, height: number): number =>
  Math.min(sharpestRatio(), Math.sqrt(PIXELS_TO_START / Math.max(1, width * height)))

const total = (frames: number[]): number => frames.reduce((sum, frame) => sum + frame, 0)

function judge(frames: number[], limit: number) {
  const isLate = (frame: number): boolean => frame > limit
  const steady = frames
    .toSorted((a, b) => a - b)
    .slice(0, frames.length - Math.floor(frames.length * SOME))
  return {
    pace: total(steady) / steady.length,
    late: frames.slice(-ENDING).some(isLate) ? frames.filter(isLate).length / frames.length : 0
  }
}

export function createQuality(start: number, best: number) {
  let limit = LATE
  let ratio = start
  let slowAt = best
  let frames: number[] = []
  let settling = 0
  let trial: { from: number; pace: number } | null = null
  let wait = FIRST_WAIT
  let hold = 0
  let calm = 0
  let strikes = 0

  const draw = (next: number) => {
    ratio = next
    settling = SETTLE
    calm = 0
    strikes = 0
    return ratio
  }
  const attempt = (next: number, pace: number) => {
    trial = { from: ratio, pace }
    return draw(next)
  }
  const giveUp = (from: number) => {
    wait = Math.min(wait * 2, LONGEST_WAIT)
    return draw(from)
  }

  return (milliseconds: number): number => {
    if (settling > 0) {
      settling -= 1
      return ratio
    }
    frames.push(milliseconds)
    if (total(frames) < WINDOW) return ratio
    const { pace, late } = judge(frames, limit)
    const isSlow = late > SOME
    frames = []
    if (isSlow) slowAt = ratio

    if (trial) {
      const { from, pace: before } = trial
      const share = ratio / from
      const isStuck = isSlow && pace > before * HELPED
      if (share < 1 && isStuck && ratio > FLOOR) return draw(FLOOR)
      trial = null
      if (share > 1 && isSlow) return giveUp(from)
      if (share > 1) {
        wait = FIRST_WAIT
        return ratio
      }
      if (isStuck) {
        limit = Math.max(LATE, pace * PATIENCE)
        hold = wait
        return giveUp(from)
      }
      if (pace < before * share * share * NOT_OURS) return attempt(from, pace)
      if (ratio === FLOOR && !isSlow) return attempt(Math.sqrt(ratio * from), pace)
    }
    if (hold > 0) {
      hold -= 1
      return ratio
    }
    if (isSlow) {
      calm = 0
      strikes += late > MANY ? 2 : 1
      return strikes > 1 && ratio > FLOOR ? attempt(Math.max(FLOOR, ratio * DROP), pace) : ratio
    }
    strikes = 0
    calm += 1
    if (ratio === best || calm < wait) return ratio
    return attempt(Math.min(best, Math.max(ratio * CLIMB, Math.sqrt(ratio * slowAt))), pace)
  }
}
