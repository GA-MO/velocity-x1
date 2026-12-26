import { at, type Vec3 } from './math'
import type { Mesh } from './mesher'

export interface Builder {
  positions: number[]
  normals: number[]
  uvs: number[]
  indices: number[]
}

export const createBuilder = (): Builder => ({ positions: [], normals: [], uvs: [], indices: [] })

export function quad(b: Builder, p: [Vec3, Vec3, Vec3, Vec3], uv?: [number, number][]) {
  const [a, c, d] = [p[0], p[1], p[3]]
  const e1 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  const e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]
  const n = [
    at(e1, 1) * at(e2, 2) - at(e1, 2) * at(e2, 1),
    at(e1, 2) * at(e2, 0) - at(e1, 0) * at(e2, 2),
    at(e1, 0) * at(e2, 1) - at(e1, 1) * at(e2, 0)
  ]
  const length = Math.hypot(...n) || 1
  const base = b.positions.length / 3
  p.forEach((v, i) => {
    b.positions.push(...v)
    b.normals.push(at(n, 0) / length, at(n, 1) / length, at(n, 2) / length)
    const t = uv?.[i] ?? [0, 0]
    b.uvs.push(t[0], t[1])
  })
  b.indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
}

export function finish(b: Builder): Mesh & { uvs: Float32Array } {
  return {
    positions: new Float32Array(b.positions),
    normals: new Float32Array(b.normals),
    uvs: new Float32Array(b.uvs),
    indices: new Uint32Array(b.indices)
  }
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
]
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

export function strip(b: Builder, path: Vec3[], up: Vec3, halfWidth: number, halfDepth: number) {
  const count = path.length
  const ring = (i: number): [Vec3, Vec3, Vec3, Vec3] => {
    const p = path[i] ?? [0, 0, 0]
    const before = path[Math.max(i - 1, 0)] ?? p
    const after = path[Math.min(i + 1, count - 1)] ?? p
    const t = unit(sub(after, before))
    const side = unit(cross(t, up))
    const w = unit(cross(side, t))
    const corner = (u: number, v: number): Vec3 => [
      p[0] + w[0] * u * halfWidth + side[0] * v * halfDepth,
      p[1] + w[1] * u * halfWidth + side[1] * v * halfDepth,
      p[2] + w[2] * u * halfWidth + side[2] * v * halfDepth
    ]
    return [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)]
  }
  for (let i = 0; i < count - 1; i++) {
    const a = ring(i)
    const c = ring(i + 1)
    const u0 = i / (count - 1)
    const u1 = (i + 1) / (count - 1)
    for (let s = 0; s < 4; s++) {
      const n = (s + 1) % 4
      const [p0, p1, p2, p3] = [a[s], a[n], c[n], c[s]]
      if (!p0 || !p1 || !p2 || !p3) continue
      quad(
        b,
        [p0, p1, p2, p3],
        [
          [u0, s / 4],
          [u0, (s + 1) / 4],
          [u1, (s + 1) / 4],
          [u1, s / 4]
        ]
      )
    }
  }
  const first = ring(0)
  const last = ring(count - 1)
  quad(b, [first[3], first[2], first[1], first[0]])
  quad(b, last)
}

export function hexahedron(b: Builder, front: Vec3[], back: Vec3[]) {
  const [f0, f1, f2, f3] = front
  const [b0, b1, b2, b3] = back
  if (!f0 || !f1 || !f2 || !f3 || !b0 || !b1 || !b2 || !b3) return
  const centre = [...front, ...back].reduce<Vec3>(
    (sum, v) => [sum[0] + v[0] / 8, sum[1] + v[1] / 8, sum[2] + v[2] / 8],
    [0, 0, 0]
  )
  const faces: [Vec3, Vec3, Vec3, Vec3][] = [
    [f0, f1, f2, f3],
    [b1, b0, b3, b2],
    [f1, b1, b2, f2],
    [b0, f0, f3, b3],
    [f3, f2, b2, b3],
    [b0, b1, f1, f0]
  ]
  for (const [p, q, r, s] of faces) {
    const n = cross(sub(q, p), sub(s, p))
    const out = sub(p, centre)
    if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] >= 0) quad(b, [p, q, r, s])
    else quad(b, [p, s, r, q])
  }
}

export function inward({ positions, normals, indices }: Mesh): Mesh {
  const turned = indices.slice()
  for (let t = 0; t < turned.length; t += 3) {
    turned[t + 1] = at(indices, t + 2)
    turned[t + 2] = at(indices, t + 1)
  }
  return { positions, normals: normals.map((v) => -v), indices: turned }
}

export function mendNormals<T extends Mesh>(mesh: T): T {
  const count = mesh.normals.length / 3
  const broken = new Set<number>()
  for (let i = 0; i < count; i++) {
    const size = Math.hypot(
      at(mesh.normals, i * 3),
      at(mesh.normals, i * 3 + 1),
      at(mesh.normals, i * 3 + 2)
    )
    if (!(size > 0.5 && size < 1.5)) broken.add(i)
  }
  if (broken.size === 0) return mesh
  const normals = mesh.normals.slice()
  for (const i of broken) normals.fill(0, i * 3, i * 3 + 3)
  const point = (i: number): Vec3 => [
    at(mesh.positions, i * 3),
    at(mesh.positions, i * 3 + 1),
    at(mesh.positions, i * 3 + 2)
  ]
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const corners = [at(mesh.indices, t), at(mesh.indices, t + 1), at(mesh.indices, t + 2)]
    if (!corners.some((i) => broken.has(i))) continue
    const [a, b, c] = corners.map(point)
    if (!a || !b || !c) continue
    const face = cross(sub(b, a), sub(c, a))
    for (const i of corners)
      if (broken.has(i))
        for (const k of [0, 1, 2] as const) normals[i * 3 + k] = at(normals, i * 3 + k) + face[k]
  }
  for (const i of broken) {
    const size = Math.hypot(at(normals, i * 3), at(normals, i * 3 + 1), at(normals, i * 3 + 2))
    if (size < 1e-12) normals.set([0, 1, 0], i * 3)
    else for (let k = 0; k < 3; k++) normals[i * 3 + k] = at(normals, i * 3 + k) / size
  }
  return { ...mesh, normals }
}

export function smoothNormals(mesh: Mesh, creaseDot: number) {
  const { positions, normals } = mesh
  const cells = new Map<string, number[]>()
  const count = positions.length / 3
  const keyOf = (i: number) =>
    `${Math.round((positions[i * 3] ?? 0) * 2e4)}:${Math.round((positions[i * 3 + 1] ?? 0) * 2e4)}:${Math.round((positions[i * 3 + 2] ?? 0) * 2e4)}`
  for (let i = 0; i < count; i++) {
    const key = keyOf(i)
    const list = cells.get(key)
    if (list) list.push(i)
    else cells.set(key, [i])
  }
  const source = normals.slice()
  const n = (i: number, axis: number) => source[i * 3 + axis] ?? 0
  for (const list of cells.values())
    for (const i of list) {
      let x = 0
      let y = 0
      let z = 0
      for (const j of list) {
        if (n(i, 0) * n(j, 0) + n(i, 1) * n(j, 1) + n(i, 2) * n(j, 2) < creaseDot) continue
        x += n(j, 0)
        y += n(j, 1)
        z += n(j, 2)
      }
      const length = Math.hypot(x, y, z) || 1
      normals[i * 3] = x / length
      normals[i * 3 + 1] = y / length
      normals[i * 3 + 2] = z / length
    }
}
