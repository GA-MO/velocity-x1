import { at, clamp, gradient, slopeOf, type Field, type Vec3 } from './math'
import type { Mesh } from './mesher'

export interface Opening {
  carve: Field
  round: number
  depth: number
}

type Level = (point: Vec3) => number

const STEP = 0.0004
const FILLET = 5
const WALL = 3

const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t
]
const add = (p: Vec3, d: Vec3, amount: number): Vec3 => [
  p[0] + d[0] * amount,
  p[1] + d[1] * amount,
  p[2] + d[2] * amount
]
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a: Vec3): Vec3 => {
  const size = Math.hypot(...a) || 1
  return [a[0] / size, a[1] / size, a[2] / size]
}

function settle(field: Field, point: Vec3, reach: number): Vec3 {
  let p = point
  for (let i = 0; i < 3; i++) {
    const slope = slopeOf(field, ...p, STEP)
    if (slope < 0.05) return p
    p = add(p, gradient(field, ...p, STEP), clamp(-field(...p) / slope, -reach, reach))
  }
  return p
}

export function edgeOf(surface: Field, openings: Opening[]) {
  const nearest = (p: Vec3): { opening: Opening; level: number } => {
    let found = openings[0]
    let best = Number.POSITIVE_INFINITY
    let normal: Vec3 | null = null
    for (const opening of openings) {
      const { carve, round } = opening
      let level = carve(...p) - round
      if (Math.abs(level) < round * 4) {
        normal ??= gradient(surface, ...p, STEP)
        level = carve(...add(p, normal, -round)) - round
      }
      if (level < best) {
        best = level
        found = opening
      }
    }
    if (!found) throw new Error('no openings')
    return { opening: found, level: best }
  }
  return nearest
}

export function clip(mesh: Mesh, surface: Field, level: Level, cell: number): Mesh {
  const count = mesh.positions.length / 3
  const points: Vec3[] = Array.from({ length: count }, (_, i): Vec3 => [
    at(mesh.positions, i * 3),
    at(mesh.positions, i * 3 + 1),
    at(mesh.positions, i * 3 + 2)
  ])
  const normals: Vec3[] = Array.from({ length: count }, (_, i): Vec3 => [
    at(mesh.normals, i * 3),
    at(mesh.normals, i * 3 + 1),
    at(mesh.normals, i * 3 + 2)
  ])
  const values = points.map(level)
  points.forEach((start, i) => {
    if (Math.abs(at(values, i)) > cell * 0.45) return
    let p = start
    for (let step = 0; step < 4; step++) {
      const n = gradient(surface, ...p, STEP)
      const g: Vec3 = [
        (level([p[0] + STEP, p[1], p[2]]) - level([p[0] - STEP, p[1], p[2]])) / (2 * STEP),
        (level([p[0], p[1] + STEP, p[2]]) - level([p[0], p[1] - STEP, p[2]])) / (2 * STEP),
        (level([p[0], p[1], p[2] + STEP]) - level([p[0], p[1], p[2] - STEP])) / (2 * STEP)
      ]
      const along = add(g, n, -dot(g, n))
      const size = dot(along, along)
      if (size < 0.02) return
      p = settle(surface, add(p, along, -level(p) / size), cell)
    }
    const moved = Math.hypot(p[0] - start[0], p[1] - start[1], p[2] - start[2])
    if (moved > cell * 0.3 || Math.abs(level(p)) > 2e-5) return
    points[i] = p
    normals[i] = gradient(surface, ...p, STEP)
    values[i] = 0
  })

  const crossings = new Map<string, number>()
  const crossing = (a: number, b: number): number => {
    const key = a < b ? `${a}:${b}` : `${b}:${a}`
    const known = crossings.get(key)
    if (known !== undefined) return known
    const pa = points[a] ?? [0, 0, 0]
    const pb = points[b] ?? [0, 0, 0]
    let low = 0
    let high = 1
    let p = pa
    for (let step = 0; step < 14; step++) {
      const middle = (low + high) / 2
      p = settle(surface, lerp(pa, pb, middle), cell)
      if (level(p) > 0 === at(values, a) > 0) low = middle
      else high = middle
    }
    const index = points.length
    points.push(p)
    normals.push(gradient(surface, ...p, STEP))
    values.push(0)
    crossings.set(key, index)
    return index
  }

  const kept: number[] = []
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const corners = [0, 1, 2].map((k) => at(mesh.indices, t + k))
    const signs = corners.map((i) => Math.sign(at(values, i)))
    if (!signs.includes(1)) continue
    if (!signs.includes(-1)) {
      kept.push(...corners)
      continue
    }
    const loop: number[] = []
    corners.forEach((i, k) => {
      const j = at(corners, (k + 1) % 3)
      if (at(signs, k) >= 0) loop.push(i)
      if (at(signs, k) * at(signs, (k + 1) % 3) < 0) loop.push(crossing(i, j))
    })
    for (let k = 1; k < loop.length - 1; k++) kept.push(at(loop, 0), at(loop, k), at(loop, k + 1))
  }
  return compact(points, normals, kept)
}

function compact(points: Vec3[], normals: Vec3[], triangles: number[]): Mesh {
  const place = new Map<number, number>()
  const indices = new Uint32Array(triangles.length)
  triangles.forEach((source, i) => {
    const target = place.get(source) ?? place.size
    place.set(source, target)
    indices[i] = target
  })
  const positions = new Float32Array(place.size * 3)
  const directions = new Float32Array(place.size * 3)
  for (const [source, target] of place) {
    positions.set(points[source] ?? [0, 0, 0], target * 3)
    directions.set(normals[source] ?? [0, 1, 0], target * 3)
  }
  return { positions, normals: directions, indices }
}

function openEdges(mesh: Mesh): [number, number][] {
  const same = new Map<string, number>()
  const first = Array.from({ length: mesh.positions.length / 3 }, (_, i) => {
    const key = [0, 1, 2].map((k) => Math.round(at(mesh.positions, i * 3 + k) * 1e6)).join()
    const known = same.get(key) ?? i
    same.set(key, known)
    return known
  })
  const edges = new Map<string, [number, number]>()
  for (let t = 0; t < mesh.indices.length; t += 3)
    for (const k of [0, 1, 2]) {
      const a = at(mesh.indices, t + k)
      const b = at(mesh.indices, t + ((k + 1) % 3))
      const back = `${at(first, b)}:${at(first, a)}`
      if (edges.has(back)) edges.delete(back)
      else edges.set(`${at(first, a)}:${at(first, b)}`, [a, b])
    }
  return [...edges.values()]
}

function turnTo(from: Vec3, to: Vec3, t: number): Vec3 {
  const angle = Math.acos(clamp(dot(from, to), -1, 1))
  const size = Math.sin(angle)
  if (size < 1e-3) return from
  const a = Math.sin((1 - t) * angle) / size
  const b = Math.sin(t * angle) / size
  return unit([from[0] * a + to[0] * b, from[1] * a + to[1] * b, from[2] * a + to[2] * b])
}

function rollInto(surface: Field, start: Vec3, { carve, round, depth }: Opening) {
  const n = gradient(surface, ...start, STEP)
  const centre = add(start, n, -round)
  const facing = (p: Vec3): Vec3 => {
    const g = gradient(carve, ...p, STEP)
    return [-g[0], -g[1], -g[2]]
  }
  let w = facing(centre)
  const rows: { point: Vec3; normal: Vec3 }[] = []
  for (let k = 1; k <= FILLET; k++) {
    const m = turnTo(n, w, k / FILLET)
    rows.push({ point: add(centre, m, round), normal: m })
  }
  let p = add(centre, w, round)
  for (let k = 0; k < WALL; k++) {
    const down = unit(add([-n[0], -n[1], -n[2]], w, dot(n, w)))
    const next = settle(carve, add(p, down, depth / WALL), round)
    if (surface(...next) < -round * 0.6) p = next
    w = facing(p)
    rows.push({ point: p, normal: w })
  }
  return rows
}

export function hem(
  mesh: Mesh,
  surface: Field,
  nearest: ReturnType<typeof edgeOf>,
  cell: number
): Mesh {
  const positions = [...mesh.positions]
  const normals = [...mesh.normals]
  const indices = [...mesh.indices]
  const columns = new Map<number, number[]>()
  const column = (index: number): number[] | null => {
    const known = columns.get(index)
    if (known) return known
    const start: Vec3 = [
      at(mesh.positions, index * 3),
      at(mesh.positions, index * 3 + 1),
      at(mesh.positions, index * 3 + 2)
    ]
    const { opening, level } = nearest(start)
    if (Math.abs(level) > cell * 0.2) return null
    const rows = [index]
    for (const { point, normal } of rollInto(surface, start, opening)) {
      rows.push(positions.length / 3)
      positions.push(...point)
      normals.push(...normal)
    }
    columns.set(index, rows)
    return rows
  }
  for (const [a, b] of openEdges(mesh)) {
    const near = column(a)
    const far = column(b)
    if (!near || !far) continue
    for (let k = 0; k < near.length - 1; k++) {
      const [p, q, r, s] = [at(far, k), at(near, k), at(near, k + 1), at(far, k + 1)]
      indices.push(p, q, r, p, r, s)
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint32Array(indices)
  }
}

export function bothSides(half: Mesh): Mesh {
  const count = half.positions.length / 3
  const other = new Uint32Array(count)
  let next = count
  for (let i = 0; i < count; i++) other[i] = Math.abs(at(half.positions, i * 3)) < 1e-6 ? i : next++
  const positions = new Float32Array(next * 3)
  const normals = new Float32Array(next * 3)
  positions.set(half.positions)
  normals.set(half.normals)
  other.forEach((target, i) => {
    if (target === i) return
    for (const [from, to] of [
      [half.positions, positions],
      [half.normals, normals]
    ] as const) {
      to[target * 3] = -at(from, i * 3)
      to[target * 3 + 1] = at(from, i * 3 + 1)
      to[target * 3 + 2] = at(from, i * 3 + 2)
    }
  })
  const indices = new Uint32Array(half.indices.length * 2)
  indices.set(half.indices)
  for (let t = 0; t < half.indices.length; t += 3) {
    const base = half.indices.length + t
    indices[base] = at(other, at(half.indices, t))
    indices[base + 1] = at(other, at(half.indices, t + 2))
    indices[base + 2] = at(other, at(half.indices, t + 1))
  }
  return { positions, normals, indices }
}
