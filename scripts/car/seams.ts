import { gradient, type Field, type Vec2, type Vec3 } from './math'
import { createBuilder, finish } from './surface'

type Projection = 'side' | 'top'

interface Seam {
  points: Vec2[]
  from: Projection
  width?: number
}

export const SEAMS: Seam[] = [
  {
    from: 'side',
    points: [
      [0.98, 0.72],
      [0.93, 0.62],
      [0.86, 0.5],
      [0.8, 0.38],
      [0.75, 0.24],
      [0.72, 0.15]
    ]
  },
  {
    from: 'side',
    points: [
      [-0.36, 0.8],
      [-0.42, 0.7],
      [-0.44, 0.6],
      [-0.41, 0.48],
      [-0.33, 0.32],
      [-0.26, 0.15]
    ]
  },
  {
    from: 'side',
    points: [
      [2.2, 0.385],
      [2, 0.374],
      [1.76, 0.362]
    ]
  },
  {
    from: 'side',
    points: [
      [-1.74, 0.42],
      [-2, 0.425],
      [-2.36, 0.432]
    ]
  },
  {
    from: 'side',
    points: [
      [-1.58, 0.69],
      [-1.8, 0.735],
      [-2.05, 0.75],
      [-2.4, 0.756]
    ]
  },
  {
    from: 'top',
    points: [
      [0.6, 2.2],
      [0.59, 1.9],
      [0.575, 1.6],
      [0.545, 1.35],
      [0.46, 1.18],
      [0.38, 1.1]
    ]
  },
  {
    from: 'top',
    points: [
      [0.3, -0.98],
      [0.42, -1.1],
      [0.62, -1.24],
      [0.74, -1.6],
      [0.745, -2],
      [0.72, -2.36]
    ]
  }
]

function sample(points: Vec2[], t: number): Vec2 {
  const last = points.length - 1
  const index = Math.min(Math.floor(t * last), last - 1)
  const u = t * last - index
  const p = (i: number): Vec2 => points[Math.max(0, Math.min(last, i))] ?? [0, 0]
  const [a, b, c, d] = [p(index - 1), p(index), p(index + 1), p(index + 2)]
  const spline = (k: 0 | 1): number =>
    0.5 *
    (2 * b[k] +
      (c[k] - a[k]) * u +
      (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u +
      (3 * b[k] - 3 * c[k] + d[k] - a[k]) * u * u * u)
  return [spline(0), spline(1)]
}

type Test = (point: Vec3) => boolean

function project(field: Field, isPanel: Test, from: Projection, [u, v]: Vec2): Vec3 | null {
  let depth = from === 'side' ? 1.2 : 1.25
  for (let i = 0; i < 1200; i++) {
    const p: Vec3 = from === 'side' ? [depth, v, u] : [u, depth, v]
    const d = field(...p)
    if (d < 0.0004) return isPanel(p) ? p : null
    depth -= Math.min(Math.max(d * 0.35, 0.0004), 0.02)
    if (depth < 0.05) return null
  }
  return null
}

export function seams(field: Field, isPanel: Test, list: Seam[]) {
  const b = createBuilder()
  for (const { points, from, width = 0.0042 } of list) {
    const count = 90
    const path: { p: Vec3; n: Vec3 }[] = []
    const flush = () => {
      for (const side of [1, -1]) {
        const base = b.positions.length / 3
        path.forEach(({ p, n }, i) => {
          const before = (path[Math.max(i - 1, 0)] ?? path[0])?.p ?? p
          const after = (path[Math.min(i + 1, path.length - 1)] ?? path[0])?.p ?? p
          const t: Vec3 = [after[0] - before[0], after[1] - before[1], after[2] - before[2]]
          const w: Vec3 = [
            t[1] * n[2] - t[2] * n[1],
            t[2] * n[0] - t[0] * n[2],
            t[0] * n[1] - t[1] * n[0]
          ]
          const length = Math.hypot(...w) || 1
          for (const s of [-1, 1]) {
            const k = (s * width) / 2 / length
            b.positions.push(
              side * (p[0] + w[0] * k + n[0] * 0.0007),
              p[1] + w[1] * k + n[1] * 0.0007,
              p[2] + w[2] * k + n[2] * 0.0007
            )
            b.normals.push(side * n[0], n[1], n[2])
            b.uvs.push(i / path.length, s * 0.5 + 0.5)
          }
          if (i === 0) return
          const a = base + (i - 1) * 2
          if (side < 0) b.indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
          else b.indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
        })
      }
      path.length = 0
    }
    for (let i = 0; i < count; i++) {
      const p = project(field, isPanel, from, sample(points, i / (count - 1)))
      const last = path.at(-1)?.p
      if (!p || (last && Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) > 0.05)) {
        if (path.length > 1) flush()
        path.length = 0
      }
      if (p) path.push({ p, n: gradient(field, p[0], p[1], p[2], 0.002) })
    }
    if (path.length > 1) flush()
  }
  return finish(b)
}
