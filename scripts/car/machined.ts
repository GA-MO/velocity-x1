import { ShapeUtils, Vector2 } from 'three'
import type { Quad } from './loft'
import type { Vec2, Vec3 } from './math'

const TAU = Math.PI * 2

export const polar = (radius: number, angle: number, x: number): Vec3 => [
  x,
  Math.sin(angle) * radius,
  Math.cos(angle) * radius
]

export const around = <T>(count: number, build: (angle: number, index: number) => T): T[] =>
  Array.from({ length: count }, (_, i) => build((i / count) * TAU, i))

export function turned(profile: Vec2[], segments = 96): Quad[] {
  return profile.flatMap((from, i) => {
    const to = profile[(i + 1) % profile.length] ?? from
    return around(segments, (a): Quad => {
      const b = a + TAU / segments
      return [
        polar(from[0], a, from[1]),
        polar(to[0], a, to[1]),
        polar(to[0], b, to[1]),
        polar(from[0], b, from[1])
      ]
    })
  })
}

export function ringOf(
  inner: number,
  outer: number,
  from: number,
  to: number,
  chamfer: number
): Vec2[] {
  return [
    [outer, from + chamfer],
    [outer, to - chamfer],
    [outer - chamfer, to],
    [inner + chamfer, to],
    [inner, to - chamfer],
    [inner, from + chamfer],
    [inner + chamfer, from],
    [outer - chamfer, from]
  ]
}

export const circle = (radius: number, count: number, centre: Vec2 = [0, 0]): Vec2[] =>
  around(count, (a): Vec2 => [centre[0] + Math.cos(a) * radius, centre[1] + Math.sin(a) * radius])

export function sector(
  centre: number,
  half: number,
  inner: number,
  outer: number,
  round: number,
  steps = 5
): Vec2[] {
  const corner = (radius: number, side: number, inwards: number, from: number): Vec2[] => {
    const r = radius + inwards * round
    const a = centre + side * (half - round / r)
    const at: Vec2 = [Math.cos(a) * r, Math.sin(a) * r]
    return Array.from({ length: steps + 1 }, (_, i): Vec2 => {
      const turn = a + from + ((i / steps) * Math.PI) / 2
      return [at[0] + Math.cos(turn) * round, at[1] + Math.sin(turn) * round]
    })
  }
  const arc = (radius: number, from: number, to: number): Vec2[] =>
    Array.from({ length: 4 }, (_, i): Vec2 => {
      const a = centre + from + ((to - from) * (i + 1)) / 5
      return [Math.cos(a) * radius, Math.sin(a) * radius]
    })
  const slim = half * 0.86
  return [
    ...corner(outer, -1, -1, -Math.PI / 2),
    ...arc(outer, -slim, slim),
    ...corner(outer, 1, -1, 0),
    ...corner(inner, 1, 1, Math.PI / 2),
    ...arc(inner, slim, -slim),
    ...corner(inner, -1, 1, Math.PI)
  ]
}

function normal([ax, ay]: Vec2, [bx, by]: Vec2): Vec2 {
  const size = Math.hypot(bx - ax, by - ay) || 1
  return [-(by - ay) / size, (bx - ax) / size]
}

function shrink(loop: Vec2[], amount: number): Vec2[] {
  return loop.map((point, i): Vec2 => {
    const before = loop.at(i - 1) ?? point
    const after = loop[(i + 1) % loop.length] ?? point
    const m = normal(before, point)
    const n = normal(point, after)
    const sum: Vec2 = [m[0] + n[0], m[1] + n[1]]
    const reach = amount / Math.max(1 + m[0] * n[0] + m[1] * n[1], 0.4)
    return [point[0] + sum[0] * reach, point[1] + sum[1] * reach]
  })
}

const area = (loop: Vec2[]): number =>
  loop.reduce((sum, [x, y], i) => {
    const [u, v] = loop[(i + 1) % loop.length] ?? [0, 0]
    return sum + x * v - u * y
  }, 0)

export function pierced(
  outline: Vec2[],
  holes: Vec2[][],
  place: (u: number, v: number, depth: number) => Vec3,
  half: number,
  bevel: number
): Quad[] {
  const rims = [
    area(outline) > 0 ? outline : outline.toReversed(),
    ...holes.map((h) => (area(h) < 0 ? h : h.toReversed()))
  ]
  const faces = rims.map((rim) => shrink(rim, bevel))
  const quads: Quad[] = []
  rims.forEach((rim, r) => {
    const face = faces[r] ?? rim
    const layers: [Vec2[], number][] = [
      [face, -half],
      [rim, -half + bevel],
      [rim, half - bevel],
      [face, half]
    ]
    for (let i = 0; i < 3; i++)
      rim.forEach((_, k) => {
        const next = (k + 1) % rim.length
        const at = (layer: number, index: number): Vec3 => {
          const [loop, depth] = layers[layer] ?? [rim, 0]
          const [u, v] = loop[index] ?? [0, 0]
          return place(u, v, depth)
        }
        quads.push([at(i, k), at(i, next), at(i + 1, next), at(i + 1, k)])
      })
  })
  const flat = faces.flat()
  const vectors = faces.map((loop) => loop.map(([u, v]) => new Vector2(u, v)))
  for (const [i = 0, j = 0, k = 0] of ShapeUtils.triangulateShape(
    vectors[0] ?? [],
    vectors.slice(1)
  )) {
    const corner = (index: number, depth: number): Vec3 => {
      const [u, v] = flat[index] ?? [0, 0]
      return place(u, v, depth)
    }
    quads.push([corner(i, half), corner(j, half), corner(k, half), corner(k, half)])
    quads.push([corner(i, -half), corner(k, -half), corner(j, -half), corner(j, -half)])
  }
  return quads
}
