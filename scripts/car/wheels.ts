import { clip, edgeOf, hem } from './hem'
import { loft, solid, type Quad } from './loft'
import { around, circle, pierced, polar, ringOf, sector, turned } from './machined'
import { curve, gradient, mix, smax, type Curve, type Field, type Vec2, type Vec3 } from './math'
import { mergeMeshes, type Mesh } from './mesher'
import { createBuilder, finish, quad, smoothNormals } from './surface'

const TAU = Math.PI * 2

const HARD = 0.8

const BARREL: Vec2[] = [
  [0.2772, 0.121],
  [0.2772, 0.1262],
  [0.2755, 0.1282],
  [0.2682, 0.1282],
  [0.2655, 0.1262],
  [0.2632, 0.1185],
  [0.2575, 0.107],
  [0.252, 0.092],
  [0.2482, 0.07],
  [0.2455, 0.03],
  [0.2448, -0.02],
  [0.2466, -0.07],
  [0.2512, -0.1],
  [0.2585, -0.118],
  [0.2655, -0.1262],
  [0.2755, -0.1262],
  [0.2755, -0.118],
  [0.258, -0.09],
  [0.254, 0.02],
  [0.262, 0.1]
]

type Section = (r: number, t: number) => { angle: number; x: number }

function spoke(
  from: number,
  to: number,
  half: Curve,
  depth: Curve,
  chamfer: number,
  at: Section,
  steps = 20
): Quad[] {
  return loft(
    Array.from({ length: steps + 1 }, (_, i) => {
      const r = mix(from, to, i / steps)
      const w = half(r)
      const point = (t: number, drop: number): Vec3 => {
        const { angle, x } = at(r, t)
        return polar(r, angle, x - drop)
      }
      return [
        point(-w * 0.72, depth(r)),
        point(-w, depth(r) * 0.6),
        point(-w, chamfer),
        point(-w + chamfer, 0),
        point(w - chamfer, 0),
        point(w, chamfer),
        point(w, depth(r) * 0.6),
        point(w * 0.72, depth(r))
      ]
    })
  )
}

const bladeFace = curve([0.03, 0.046], [0.08, 0.048], [0.16, 0.064], [0.23, 0.1], [0.27, 0.119])
const bladeHalf = curve([0.04, 0.016], [0.1, 0.0118], [0.18, 0.0124], [0.24, 0.0188], [0.27, 0.03])
const bladeDepth = curve([0.04, 0.05], [0.15, 0.036], [0.27, 0.04])

export const bladeRim = () =>
  solid(
    [
      turned(BARREL, 144),
      ...around(10, (start) =>
        spoke(0.044, 0.262, bladeHalf, bladeDepth, 0.0024, (r, t) => {
          const run = Math.max(r - 0.05, 0)
          return {
            angle: start + 1.9 * (r - 0.05) - 3.2 * run * run + t / r,
            x: bladeFace(r) + t * 0.5
          }
        })
      ),
      turned(ringOf(0.026, 0.056, -0.03, 0.0545, 0.003), 96),
      turned(ringOf(0.02, 0.047, 0.03, 0.0585, 0.0016), 96)
    ],
    HARD
  )

const splitFace = curve([0.03, 0.052], [0.1, 0.058], [0.18, 0.08], [0.25, 0.11], [0.27, 0.118])
const splitHalf = curve([0.04, 0.0105], [0.1, 0.0086], [0.2, 0.0082], [0.24, 0.0104], [0.27, 0.017])
const splitDepth = curve([0.04, 0.05], [0.15, 0.036], [0.27, 0.038])

export const splitRim = () =>
  solid(
    [
      turned(BARREL, 144),
      ...around(5, (start) =>
        [1, -1].map((side) =>
          spoke(0.04, 0.262, splitHalf, splitDepth, 0.0022, (r, t) => ({
            angle: start + (side * (0.0115 + Math.max(r - 0.075, 0) * 0.37) + t) / r,
            x: splitFace(r) - side * t * 0.22
          }))
        )
      ).flat(),
      turned(ringOf(0.026, 0.062, -0.03, 0.0575, 0.0032), 96),
      turned(ringOf(0.02, 0.047, 0.03, 0.062, 0.0016), 96)
    ],
    HARD
  )

const discFace = curve(
  [0, 0.104],
  [0.05, 0.103],
  [0.09, 0.096],
  [0.15, 0.1015],
  [0.21, 0.1165],
  [0.263, 0.1225]
)
const discSurface: Field = (x, y, z) => (x - discFace(Math.hypot(y, z))) * 0.97

const discSlot: Field = (_, y, z) => {
  const r = Math.hypot(y, z)
  const step = TAU / 15
  const turn = Math.atan2(y, z) - 0.9 * (r - 0.2)
  const t = ((((turn + step / 2) % step) + step) % step) - step / 2
  return smax(Math.abs(t * r) - 0.0085, Math.abs(r - 0.213) - 0.031, 0.012)
}

function discPanel(): Mesh {
  const rows = 64
  const columns = 480
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []
  for (let i = 0; i <= rows; i++)
    for (let k = 0; k < columns; k++) {
      const r = mix(0.052, 0.264, i / rows)
      const p = polar(r, (k / columns) * TAU, discFace(r))
      positions.push(...p)
      normals.push(...gradient(discSurface, ...p, 0.0004))
    }
  for (let i = 0; i < rows; i++)
    for (let k = 0; k < columns; k++) {
      const next = (k + 1) % columns
      const [a, b, c, d] = [
        i * columns + k,
        i * columns + next,
        (i + 1) * columns + next,
        (i + 1) * columns + k
      ]
      indices.push(a, b, c, a, c, d)
    }
  const panel = {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint32Array(indices)
  }
  const edge = edgeOf(discSurface, [{ carve: discSlot, round: 0.0022, depth: 0.016 }])
  const cell = 0.0034
  return hem(
    clip(panel, discSurface, (p) => edge(p).level, cell),
    discSurface,
    edge,
    cell
  )
}

export const discRim = () =>
  mergeMeshes([
    discPanel(),
    solid(
      [
        turned(BARREL, 144),
        turned(ringOf(0.036, 0.0535, 0.07, 0.1062, 0.0014), 96),
        turned(ringOf(0.004, 0.0335, 0.07, 0.1035, 0.0024), 96)
      ],
      HARD
    )
  ])

export function spinVeil(): Mesh & { uvs: Float32Array } {
  const profile = Array.from({ length: 15 }, (_, i): Vec2 => {
    const r = mix(0.05, 0.264, i / 14)
    return [r, bladeFace(r) + 0.002]
  })
  return lathe(profile.toReversed(), 72)
}

export const lockNut = () =>
  solid(
    [
      pierced(
        circle(0.0285, 6),
        [circle(0.0125, 32)],
        (u, v, d) => [0.066 + d, v, u],
        0.0175,
        0.0028
      ),
      turned(ringOf(0.02, 0.0365, 0.05, 0.0612, 0.0018), 72)
    ],
    HARD
  )

const besideDisc =
  (x: number) =>
  (u: number, v: number, depth: number): Vec3 => [x + depth, v, u]

export function caliper() {
  const pads = [-0.27, 0, 0.27].map((turn) =>
    pierced(sector(0.35 + turn, 0.1, 0.152, 0.205, 0.008, 5), [], besideDisc(0.043), 0.0035, 0.0016)
  )
  return solid(
    [
      pierced(sector(0.35, 0.5, 0.13, 0.226, 0.014, 6), [], besideDisc(-0.006), 0.047, 0.006),
      ...pads
    ],
    HARD
  )
}

function lathe(
  profile: [number, number][],
  segments: number,
  from = 0,
  to = TAU
): Mesh & { uvs: Float32Array } {
  const b = createBuilder()
  const point = (i: number, s: number): Vec3 => {
    const [r, x] = profile[i] ?? [0, 0]
    const a = from + ((to - from) * s) / segments
    return [x, Math.sin(a) * r, Math.cos(a) * r]
  }
  for (let i = 0; i < profile.length - 1; i++)
    for (let s = 0; s < segments; s++)
      quad(
        b,
        [point(i, s), point(i + 1, s), point(i + 1, s + 1), point(i, s + 1)],
        [
          [s / segments, i / (profile.length - 1)],
          [s / segments, (i + 1) / (profile.length - 1)],
          [(s + 1) / segments, (i + 1) / (profile.length - 1)],
          [(s + 1) / segments, i / (profile.length - 1)]
        ]
      )
  const mesh = finish(b)
  smoothNormals(mesh, 0.6)
  return mesh
}

const groove = (x: number): [number, number][] => [
  [0.352, x - 0.0065],
  [0.3455, x - 0.0045],
  [0.3455, x + 0.0045],
  [0.352, x + 0.0065]
]

export function tyre(): Mesh & { uvs: Float32Array } {
  const profile: [number, number][] = [
    [0.264, -0.112],
    [0.274, -0.126],
    [0.286, -0.133],
    [0.304, -0.139],
    [0.322, -0.139],
    [0.337, -0.132],
    [0.347, -0.119],
    [0.351, -0.104],
    ...groove(-0.062),
    ...groove(-0.018),
    ...groove(0.026),
    ...groove(0.068),
    [0.351, 0.104],
    [0.347, 0.119],
    [0.337, 0.132],
    [0.322, 0.139],
    [0.304, 0.139],
    [0.286, 0.133],
    [0.274, 0.126],
    [0.264, 0.112]
  ]
  return lathe(profile, 96)
}

export function brakeDisc(): Mesh & { uvs: Float32Array } {
  return lathe(
    [
      [0.07, 0.03],
      [0.108, 0.03],
      [0.11, 0.012],
      [0.2, 0.012],
      [0.2, 0.004],
      [0.194, 0.004],
      [0.194, -0.004],
      [0.2, -0.004],
      [0.2, -0.012],
      [0.11, -0.012],
      [0.07, -0.012]
    ],
    96
  )
}

export function drillHoles(): Mesh & { uvs: Float32Array } {
  const b = createBuilder()
  for (let row = 0; row < 24; row++)
    for (let k = 0; k < 5; k++) {
      const r = 0.122 + k * 0.0165
      const a = (row / 24) * TAU + k * 0.09
      const cy = Math.sin(a) * r
      const cz = Math.cos(a) * r
      for (const side of [1, -1]) {
        const x = side * 0.0123
        for (let q = 0; q < 2; q++) {
          const at = (i: number): Vec3 => {
            const w = ((q * 3 + i) / 6) * TAU * side
            return [x, cy + Math.sin(w) * 0.0036, cz + Math.cos(w) * 0.0036]
          }
          quad(b, [at(0), at(1), at(2), at(3)])
        }
      }
    }
  return finish(b)
}

export function placeWheel(mesh: Mesh, centre: Vec3, scale: Vec3, mirrorX: boolean): Mesh {
  const s = mirrorX ? -1 : 1
  const positions = mesh.positions.slice()
  const normals = mesh.normals.slice()
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = (positions[i] ?? 0) * scale[0] * s + centre[0]
    positions[i + 1] = (positions[i + 1] ?? 0) * scale[1] + centre[1]
    positions[i + 2] = (positions[i + 2] ?? 0) * scale[2] + centre[2]
    normals[i] = (normals[i] ?? 0) * s
  }
  const indices = mesh.indices.slice()
  if (mirrorX)
    for (let i = 0; i < indices.length; i += 3) {
      const b = indices[i + 1] ?? 0
      indices[i + 1] = indices[i + 2] ?? 0
      indices[i + 2] = b
    }
  return { positions, normals, indices }
}
