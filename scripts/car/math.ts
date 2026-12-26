export type Field = (x: number, y: number, z: number) => number
export type Curve = (t: number) => number
export type Vec3 = [number, number, number]

export const at = (values: ArrayLike<number>, index: number): number => values[index] ?? 0

export const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value))

export const mix = (from: number, to: number, amount: number): number => from + (to - from) * amount

export function smoothstep(low: number, high: number, value: number): number {
  const t = clamp((value - low) / (high - low), 0, 1)
  return t * t * (3 - 2 * t)
}

export function smin(a: number, b: number, radius: number): number {
  const gap = Math.max(radius - Math.abs(a - b), 0) / radius
  return Math.min(a, b) - (gap * gap * gap * radius) / 6
}

export const smax = (a: number, b: number, radius: number): number => -smin(-a, -b, radius)

export function curve(...knots: Vec2[]): Curve {
  const sorted = knots.toSorted((a, b) => a[0] - b[0])
  const xs = sorted.map(([x]) => x)
  const ys = sorted.map(([, y]) => y)
  const count = xs.length
  if (count === 1) return () => at(ys, 0)
  const second = new Float64Array(count)
  const scratch = new Float64Array(count)
  for (let i = 1; i < count - 1; i++) {
    const before = at(xs, i) - at(xs, i - 1)
    const span = at(xs, i + 1) - at(xs, i - 1)
    const after = at(xs, i + 1) - at(xs, i)
    const sig = before / span
    const p = sig * at(second, i - 1) + 2
    second[i] = (sig - 1) / p
    const slope = (at(ys, i + 1) - at(ys, i)) / after - (at(ys, i) - at(ys, i - 1)) / before
    scratch[i] = ((6 * slope) / span - sig * at(scratch, i - 1)) / p
  }
  for (let i = count - 2; i >= 0; i--) {
    second[i] = at(second, i) * at(second, i + 1) + at(scratch, i)
  }
  const first = at(xs, 0)
  const last = at(xs, count - 1)
  const interior = (t: number): number => {
    let low = 0
    let high = count - 1
    while (high - low > 1) {
      const middle = (low + high) >> 1
      if (at(xs, middle) > t) high = middle
      else low = middle
    }
    const h = at(xs, high) - at(xs, low)
    const a = (at(xs, high) - t) / h
    const b = 1 - a
    return (
      a * at(ys, low) +
      b * at(ys, high) +
      (((a * a * a - a) * at(second, low) + (b * b * b - b) * at(second, high)) * h * h) / 6
    )
  }
  const step = 1e-4
  const startSlope = (interior(first + step) - at(ys, 0)) / step
  const endSlope = (at(ys, count - 1) - interior(last - step)) / step
  let memoT = Number.NaN
  let memo = 0
  return (t) => {
    if (t === memoT) return memo
    memoT = t
    if (t <= first) memo = at(ys, 0) + (t - first) * startSlope
    else if (t >= last) memo = at(ys, count - 1) + (t - last) * endSlope
    else memo = interior(t)
    return memo
  }
}

export type Vec2 = [number, number]

export const constant =
  (value: number): Curve =>
  () =>
    value

export function gradient(field: Field, x: number, y: number, z: number, step: number): Vec3 {
  const a = field(x + step, y - step, z - step)
  const b = field(x - step, y - step, z + step)
  const c = field(x - step, y + step, z - step)
  const d = field(x + step, y + step, z + step)
  const gx = a - b - c + d
  const gy = -a - b + c + d
  const gz = -a + b - c + d
  const length = Math.hypot(gx, gy, gz) || 1
  return [gx / length, gy / length, gz / length]
}

export function slopeOf(field: Field, x: number, y: number, z: number, step: number): number {
  const gx = field(x + step, y, z) - field(x - step, y, z)
  const gy = field(x, y + step, z) - field(x, y - step, z)
  const gz = field(x, y, z + step) - field(x, y, z - step)
  return Math.hypot(gx, gy, gz) / (2 * step)
}
