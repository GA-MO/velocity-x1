import { clamp, type Curve, type Field } from './math'

interface PodShape {
  cx: Curve
  cy: Curve
  halfWidth: Curve
  top: Curve
  bottom: Curve
  power: Curve
  front: number
  back: number
  frontRound?: number
  backRound?: number
  lean?: Curve
}

const intoCap = (z: number, end: number, round: number, direction: 1 | -1): number =>
  Math.max(0, 1 - ((end - z) * direction) / round)

export function pod(shape: PodShape): Field {
  const frontRound = shape.frontRound ?? 0.2
  const backRound = shape.backRound ?? 0.2
  return (x, y, z) => {
    const inner = clamp(z, shape.back, shape.front)
    const nose = intoCap(z, shape.front, frontRound, 1)
    const tail = intoCap(z, shape.back, backRound, -1)
    const cap = Math.max(nose, tail)
    const depth = cap * (nose > tail ? frontRound : backRound)
    const dy = y - shape.cy(inner)
    const lean = shape.lean ? shape.lean(inner) * dy : 0
    const dx = x - shape.cx(inner) - lean
    const a = shape.halfWidth(inner)
    const b = dy > 0 ? shape.top(inner) : shape.bottom(inner)
    const n = shape.power(inner)
    const across = (Math.abs(dx / a) ** n + Math.abs(dy / b) ** n) ** (1 / n)
    const reach = Math.hypot(across, cap)
    return reach > 1e-6 ? Math.hypot(dx, dy, depth) * (1 - 1 / reach) : -Math.min(a, b)
  }
}

export const box =
  (cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, round: number): Field =>
  (x, y, z) => {
    const qx = Math.abs(x - cx) - hx + round
    const qy = Math.abs(y - cy) - hy + round
    const qz = Math.abs(z - cz) - hz + round
    return (
      Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) +
      Math.min(Math.max(qx, qy, qz), 0) -
      round
    )
  }

export const axleCylinder =
  (cy: number, cz: number, radius: number, from: number, to: number): Field =>
  (x, y, z) => {
    const radial = Math.hypot(y - cy, z - cz) - radius
    const axial = Math.max(from - x, x - to)
    return (
      Math.min(Math.max(radial, axial), 0) + Math.hypot(Math.max(radial, 0), Math.max(axial, 0))
    )
  }

type Outline = [number, number][]

export function outline(points: Outline, round = 0): (u: number, v: number) => number {
  const count = points.length
  return (u, v) => {
    let best = Number.POSITIVE_INFINITY
    let sign = 1
    for (let i = 0, j = count - 1; i < count; j = i++) {
      const [ax, ay] = points[i] ?? [0, 0]
      const [bx, by] = points[j] ?? [0, 0]
      const ex = bx - ax
      const ey = by - ay
      const wx = u - ax
      const wy = v - ay
      const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1)
      const dx = wx - ex * t
      const dy = wy - ey * t
      best = Math.min(best, dx * dx + dy * dy)
      const above = v >= ay
      const below = v < by
      const left = ex * wy > ey * wx
      if ((above && below && left) || (!above && !below && !left)) sign = -sign
    }
    return sign * Math.sqrt(best) - round
  }
}
