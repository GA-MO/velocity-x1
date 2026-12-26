import { ShapeUtils, Vector2 } from 'three'
import type { Vec2, Vec3 } from './math'
import type { Mesh } from './mesher'
import { createBuilder, finish, quad, smoothNormals } from './surface'

export type Quad = [Vec3, Vec3, Vec3, Vec3]

const tetra = (a: Vec3, b: Vec3, c: Vec3): number =>
  a[0] * (b[1] * c[2] - b[2] * c[1]) +
  a[1] * (b[2] * c[0] - b[0] * c[2]) +
  a[2] * (b[0] * c[1] - b[1] * c[0])

const volume = (quads: Quad[]): number =>
  quads.reduce((sum, [p, q, r, s]) => sum + tetra(p, q, r) + tetra(p, r, s), 0)

export function solid(shapes: Quad[][], crease = 0.6): Mesh & { uvs: Float32Array } {
  const b = createBuilder()
  for (const quads of shapes) {
    const outward = volume(quads) > 0
    for (const [p, q, r, s] of quads) quad(b, outward ? [p, q, r, s] : [p, s, r, q])
  }
  const mesh = finish(b)
  smoothNormals(mesh, crease)
  return mesh
}

export function loft(sections: Vec3[][]): Quad[] {
  const quads: Quad[] = []
  const join = (a?: Vec3, b?: Vec3, c?: Vec3, d?: Vec3) => {
    if (a && b && c && d) quads.push([a, b, c, d])
  }
  const count = sections[0]?.length ?? 0
  for (let i = 0; i < sections.length - 1; i++)
    for (let k = 0; k < count; k++) {
      const next = (k + 1) % count
      join(sections[i]?.[k], sections[i]?.[next], sections[i + 1]?.[next], sections[i + 1]?.[k])
    }
  const cap = (loop: Vec3[], isLast: boolean) => {
    for (let k = 0; k < count / 2 - 1; k++) {
      const [a, b, c, d] = [loop[k], loop[k + 1], loop[count - 2 - k], loop[count - 1 - k]]
      if (isLast) join(a, b, c, d)
      else join(a, d, c, b)
    }
  }
  cap(sections[0] ?? [], false)
  cap(sections.at(-1) ?? [], true)
  return quads
}

const edge = (from: Vec2, to: Vec2): number =>
  Math.atan2(to[1] - from[1], to[0] - from[0]) - Math.PI / 2

function expand(points: Vec2[], radius: number, steps = 5): Vec2[] {
  const area = points.reduce((sum, [x, y], i) => {
    const [u, v] = points[(i + 1) % points.length] ?? [0, 0]
    return sum + x * v - u * y
  }, 0)
  const loop = area > 0 ? points : points.toReversed()
  const out: Vec2[] = []
  loop.forEach((point, i) => {
    const before = loop.at(i - 1) ?? point
    const after = loop[(i + 1) % loop.length] ?? point
    const start = edge(before, point)
    const turn = ((edge(point, after) - start + Math.PI * 3) % (Math.PI * 2)) - Math.PI
    if (turn > 0)
      for (let k = 0; k <= steps; k++) {
        const angle = start + (turn * k) / steps
        out.push([point[0] + Math.cos(angle) * radius, point[1] + Math.sin(angle) * radius])
      }
    else {
      const reach = radius / Math.cos(turn / 2)
      const angle = start + turn / 2
      out.push([point[0] + Math.cos(angle) * reach, point[1] + Math.sin(angle) * reach])
    }
  })
  return out
}

export function plate(
  points: Vec2[],
  place: (u: number, v: number, side: number) => Vec3,
  half: number,
  round = 0.01,
  bevel = 0.0016
): Quad[] {
  const rim = expand(points, round)
  const face = expand(points, round - bevel)
  const quads: Quad[] = []
  const ring = (loop: Vec2[], depth: number): Vec3[] => loop.map(([u, v]) => place(u, v, depth))
  const layers = [
    ring(face, -half),
    ring(rim, -half + bevel),
    ring(rim, half - bevel),
    ring(face, half)
  ]
  for (let i = 0; i < 3; i++)
    rim.forEach((_, k) => {
      const next = (k + 1) % rim.length
      const [a, b, c, d] = [
        layers[i]?.[k],
        layers[i]?.[next],
        layers[i + 1]?.[next],
        layers[i + 1]?.[k]
      ]
      if (a && b && c && d) quads.push([a, b, c, d])
    })
  const triangles = ShapeUtils.triangulateShape(
    face.map(([u, v]) => new Vector2(u, v)),
    []
  )
  for (const [i = 0, j = 0, k = 0] of triangles) {
    const near = [layers[3]?.[i], layers[3]?.[j], layers[3]?.[k]]
    const far = [layers[0]?.[i], layers[0]?.[j], layers[0]?.[k]]
    if (near[0] && near[1] && near[2]) quads.push([near[0], near[1], near[2], near[2]])
    if (far[0] && far[1] && far[2]) quads.push([far[0], far[2], far[1], far[1]])
  }
  return quads
}
